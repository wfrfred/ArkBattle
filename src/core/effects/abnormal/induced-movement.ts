import type { State as BattleState } from "../../battle/state.js";
import { HIGH_COST_THRESHOLD } from "../../battlefield/navigation/map.js";
import * as navigation from "../../battlefield/navigation/query.js";
import * as rng from "../../battle/rng.js";
import { Vec2 } from "../../common/vector.js";
import type { Ref } from "../../common/ref.js";
import {
    forHost,
    ref as effectRef,
    setState,
    type Definition,
    type Effect,
} from "../../effect/index.js";
import { expired } from "../../effect/expiration.js";
import { Tile, World, type TilePosition, type WorldPosition } from "../../geometry/coordinate.js";
import { allows } from "../../restriction.js";
import { compose, optional, ref as unitRef, update, type Unit } from "../../unit/index.js";
import { blockable, blocker } from "../../unit/capability/blocking/index.js";
import * as route from "../../unit/capability/route/index.js";

import {
    anti,
    immunity,
    isEffectiveEffect,
    type AntiDefinition,
    type ImmunityDefinition,
} from "./rules.js";

export type InducedMovementHost = Unit & route.Route;

export interface InducedRouteState {
    readonly context: Ref<route.Context> | null;
}

export interface FearState extends InducedRouteState {
    readonly candidates: readonly TilePosition[];
}

export interface AttractState extends InducedRouteState {
    readonly target: TilePosition;
}

export type FearDefinition = Definition<FearState, InducedMovementHost>;

export type FearEffect = Effect<FearState, InducedMovementHost>;

export type AttractDefinition = Definition<AttractState, InducedMovementHost>;

export type AttractEffect = Effect<AttractState, InducedMovementHost>;

type InducedState = FearState | AttractState;

type InducedEffect = Effect<InducedState, InducedMovementHost>;

const FEAR = "control/fear";
const ATTRACT = "control/attract";
const PRIORITIES = { [FEAR]: 2, [ATTRACT]: 1 } as const;
const FEAR_RADIUS_SQUARED = 10 ** 2;
const FEAR_CONE_RECIPROCAL_COS_SQUARED = 2;
const FEAR_PATH_COST_LIMIT = 5;
const FEAR_OFFSET_SPAN = 0.5;
const BLOCK_RESTRICTION = { allows: () => false };

function plan(start: TilePosition, target: TilePosition | null, offset: WorldPosition): route.Plan {
    return {
        startPosition: start,
        destination: null,
        checkpoints:
            target === null
                ? []
                : [{ type: "MOVE", position: target, offset, randomizeOffset: false }],
    };
}

function restrict(
    battle: BattleState,
    self: Effect<InducedRouteState, InducedMovementHost>,
    enabled: boolean,
): BattleState {
    const host = self.ref.host;
    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }
    if (enabled) {
        const current = effectRef(self).get(battle);
        if (current === undefined || !isEffectiveEffect(battle, current)) {
            return battle;
        }
    }

    const id = `@effect/${self.id}/induced-movement`;
    const entry = { id, group: null, value: BLOCK_RESTRICTION };
    battle = update(
        battle,
        host,
        compose(
            optional(
                blockable.hasBlockable,
                enabled ? blockable.setRestriction(entry) : blockable.removeRestriction(id),
            ),
            optional(
                blocker.hasBlocker,
                enabled ? blocker.setRestriction(entry) : blocker.removeRestriction(id),
            ),
        ),
    );

    // Restrict first, to prevent reacquisition in a release callback.
    // An explicit release also cancels an unfinished block-position interpolation.
    const latest = host.get(battle);

    return enabled &&
        latest?.lifecycle === "ACTIVE" &&
        blockable.hasBlockable(latest) &&
        effectRef(self).get(battle)?.lifecycle === "ACTIVE"
        ? blockable.release(battle, unitRef(latest))
        : battle;
}

function isInduced(self: Effect): self is InducedEffect {
    return self.definition.id === FEAR || self.definition.id === ATTRACT;
}

function isFear(self: InducedEffect): self is FearEffect {
    return self.definition.id === FEAR;
}

function isAttract(self: InducedEffect): self is AttractEffect {
    return self.definition.id === ATTRACT;
}

/**
 * Each family has one cursor. The selected effect owns the current Route ref; when selection
 * changes, the ref (and therefore the controller identity) is transferred before repathing.
 */
function reconcileController(
    battle: BattleState,
    host: Ref<InducedMovementHost>,
    id: keyof typeof PRIORITIES,
    force: boolean,
): BattleState {
    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const family = forHost(battle, host)
        .filter(isInduced)
        .filter((self) => self.definition.id === id)
        .toArray();
    const owner = family.find((self) => self.state.context !== null);
    const active = family.filter(
        (self) => isEffectiveEffect(battle, self) && !expired(self.expiration, battle.tick),
    );
    const selected = id === FEAR ? active[0] : active.at(-1);
    let context = owner?.state.context ?? null;
    if (owner !== undefined && selected !== owner) {
        battle = setState(battle, effectRef(owner), { ...owner.state, context: null });
    }

    if (selected === undefined) {
        return context === null ? battle : update(battle, host, route.removeContext(context));
    }

    if (context?.get(battle) === undefined) {
        const added = route.addOverride(battle, host, {
            priority: PRIORITIES[id],
            plan: plan(World.toTile(unit.position), null, [0, 0]),
            offset: [0, 0],
            alwaysCheckCurrentPoint: false,
        });
        battle = added.state;
        context = added.value;
        force = true;
    }

    if (selected.state.context !== context) {
        battle = setState(battle, effectRef(selected), { ...selected.state, context });
        force = true;
    }

    if (!force) {
        return battle;
    }

    const latest = effectRef(selected).get(battle)!;

    if (isFear(latest)) {
        return refreshFear(battle, latest);
    }

    return isAttract(latest) ? refreshAttract(battle, latest) : battle;
}

function isSelected(
    battle: BattleState,
    self: Effect<InducedRouteState, InducedMovementHost>,
): boolean {
    const unit = self.ref.host.get(battle);

    return unit?.lifecycle === "ACTIVE" && route.activeContext(unit).ref === self.state.context;
}

function canRefresh(
    battle: BattleState,
    self: Effect<InducedRouteState, InducedMovementHost>,
): boolean {
    const unit = self.ref.host.get(battle);

    return (
        !expired(self.expiration, battle.tick) &&
        unit?.lifecycle === "ACTIVE" &&
        isSelected(battle, self) &&
        allows(battle, { self: unit }, unit.locomotion.restrictions)
    );
}

function pathDistance(
    battle: BattleState,
    self: InducedMovementHost,
    start: TilePosition,
    target: TilePosition,
): number | null {
    return navigation.distance(battle.battlefield.navigation, self.locomotion.mode, start, target);
}

/** The caller provides the terrain exclusion (notably hole tiles), since terrain identities belong to Content. */
export type FearTerrainExclusion = (battle: BattleState, position: TilePosition) => boolean;

function fearCandidates(
    battle: BattleState,
    unit: InducedMovementHost,
    source: Ref<Unit> | null,
    excluded: FearTerrainExclusion,
): readonly TilePosition[] {
    const origin = source?.get(battle)?.position;
    const destination = unit.route.main.plan.destination;
    if (origin === undefined || destination === null || Vec2.equal(origin, unit.position)) {
        return [];
    }

    const away = Vec2.sub(unit.position, origin);
    const magnitudeSquared = Vec2.distanceSquared(unit.position, origin);
    const map = battle.battlefield.map;
    const candidates: TilePosition[] = [];

    for (let row = 0; row < map.rows; row++) {
        for (let column = 0; column < map.columns; column++) {
            const position: TilePosition = [column, row];
            const center = Tile.center(position);
            const displacement = Vec2.sub(center, unit.position);
            const distanceSquared = Vec2.distanceSquared(center, unit.position);
            const dot = Vec2.dot(displacement, away);
            if (
                distanceSquared === 0 ||
                distanceSquared > FEAR_RADIUS_SQUARED ||
                dot < 0 ||
                FEAR_CONE_RECIPROCAL_COS_SQUARED * dot * dot < magnitudeSquared * distanceSquared ||
                map.markers.some(
                    (marker) => marker.type === "END" && Vec2.equal(marker.position, position),
                ) ||
                excluded(battle, position) ||
                pathDistance(battle, unit, position, destination.position) === null
            ) {
                continue;
            }

            candidates.push(position);
        }
    }

    return candidates;
}

function refreshFear(battle: BattleState, self: FearEffect): BattleState {
    const host = self.ref.host;
    const unit = host.get(battle);
    const context = self.state.context;
    if (unit?.lifecycle !== "ACTIVE" || context?.get(battle) === undefined) {
        return battle;
    }

    const start = World.toTile(unit.position);
    const map = navigation.effectiveMap(battle.battlefield.navigation, unit.locomotion.mode);
    if (!map.contains(start)) {
        // Invalid start coordinates do not replace an already generated controller route.
        // A newly installed empty context instead waits until the host returns inside the map.
        return battle;
    }

    // The native controller samples the checkpoint offset before attempting target selection.
    const x = rng.next(battle);
    const y = rng.next(x.state);
    battle = y.state;
    const offset: WorldPosition = [
        (x.value - 0.5) * FEAR_OFFSET_SPAN,
        (y.value - 0.5) * FEAR_OFFSET_SPAN,
    ];
    const candidates = [...self.state.candidates];
    let target = start;

    while (candidates.length > 0) {
        const { state, value: index } = rng.int(battle, candidates.length);
        battle = state;
        const candidate = candidates[index]!;
        const distance = pathDistance(battle, unit, start, candidate);
        if (distance !== null && distance <= FEAR_PATH_COST_LIMIT) {
            target = candidate;
            break;
        }

        // Failed destinations are dropped from this particular fear's sampled list.
        candidates.splice(index, 1);
    }

    battle = setState(battle, effectRef(self), { ...self.state, candidates });

    return update(battle, host, route.reassign(context, plan(start, target, offset)));
}

/**
 * Fear candidates come from the source/host positions at acquisition, not ongoing source tracking.
 * A missing source, coincident source or empty candidate set permits only a randomized point in
 * the host's current tile.
 * The existing Route override retains the ordinary route's identity and clock.
 */
export function createFear(excluded: FearTerrainExclusion): FearDefinition {
    return {
        id: FEAR,
        group: null,
        initialize: () => ({ context: null, candidates: [] }),
        onInstall(battle, self) {
            const unit = self.ref.host.get(battle);
            if (unit?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const candidates = fearCandidates(battle, unit, self.source, excluded);

            return setState(battle, effectRef(self), { ...self.state, candidates });
        },
        onEnable(battle, self) {
            battle = reconcileController(battle, self.ref.host, FEAR, true);

            // All active sources contribute blocking restrictions, even if they do not own the cursor.
            return restrict(battle, self, true);
        },
        onTick(battle, self) {
            if (!canRefresh(battle, self)) {
                return battle;
            }

            const context = self.state.context?.get(battle);

            return context !== undefined && context.index >= context.plan.checkpoints.length
                ? refreshFear(battle, self)
                : battle;
        },
        onDisable(battle, self) {
            battle = reconcileController(battle, self.ref.host, FEAR, false);

            return restrict(battle, self, false);
        },
    };
}

function refreshAttract(battle: BattleState, self: AttractEffect): BattleState {
    const host = self.ref.host;
    const unit = host.get(battle);
    const context = self.state.context;
    if (unit?.lifecycle !== "ACTIVE" || context?.get(battle) === undefined) {
        return battle;
    }

    const start = World.toTile(unit.position);
    const map = navigation.effectiveMap(battle.battlefield.navigation, unit.locomotion.mode);
    if (!map.contains(start)) {
        return battle;
    }

    const distance = pathDistance(battle, unit, start, self.state.target);
    // Ignore the start's contribution; attract can lead a host out of a high-cost tile.
    const reachable = distance !== null && distance - map.get(start)!.cost < HIGH_COST_THRESHOLD;
    const target = reachable ? self.state.target : start;

    return update(battle, host, route.reassign(context, plan(start, target, [0, 0])));
}

/** Attract registers a fixed target tile; source lifetime/scopes are chosen by the installing content. */
export function createAttract(target: TilePosition): AttractDefinition {
    if (!Tile.is(target)) {
        throw new TypeError("attract requires an integer target tile");
    }

    return {
        id: ATTRACT,
        group: null,
        initialize: () => ({ context: null, target }),
        onEnable(battle, self) {
            if (self.ref.host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = reconcileController(battle, self.ref.host, ATTRACT, true);

            return restrict(battle, self, true);
        },
        onTick(battle, self) {
            if (!canRefresh(battle, self)) {
                return battle;
            }

            const context = self.state.context?.get(battle);

            return context !== undefined && context.index >= context.plan.checkpoints.length
                ? refreshAttract(battle, self)
                : battle;
        },
        onDisable(battle, self) {
            battle = reconcileController(battle, self.ref.host, ATTRACT, false);

            return restrict(battle, self, false);
        },
    };
}

export const fearImmunity: ImmunityDefinition = immunity("immunity/fear", [FEAR]);

export const fearAnti: AntiDefinition = anti("anti/fear", [FEAR]);

export const attractImmunity: ImmunityDefinition = immunity("immunity/attract", [ATTRACT]);

export const attractAnti: AntiDefinition = anti("anti/attract", [ATTRACT]);
