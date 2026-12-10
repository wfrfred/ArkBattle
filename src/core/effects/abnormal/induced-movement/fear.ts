import type { State as BattleState } from "../../../battle/state.js";
import * as navigation from "../../../battlefield/navigation/query.js";
import * as rng from "../../../battle/rng.js";
import { Vec2 } from "../../../common/vector.js";
import type { Ref } from "../../../common/ref.js";
import { ref as effectRef, setState, type Definition, type Effect } from "../../../effect/index.js";
import {
    Tile,
    World,
    type TilePosition,
    type WorldPosition,
} from "../../../geometry/coordinate.js";
import { update, type Unit } from "../../../unit/index.js";
import * as route from "../../../unit/capability/route/index.js";

import {
    anti,
    hasEffectiveEffect,
    immunity,
    type AntiDefinition,
    type ImmunityDefinition,
} from "../rules.js";
import {
    FEAR,
    canRefresh,
    pathDistance,
    plan,
    reconcileController,
    restrict,
    type InducedMovementHost,
    type InducedRouteState,
} from "./controller.js";

export interface FearState extends InducedRouteState {
    readonly candidates: readonly TilePosition[];
}

export type FearEffect = Effect<FearState, InducedMovementHost>;

export type FearDefinition = Definition<FearState, InducedMovementHost>;

/** The caller provides the terrain exclusion (notably hole tiles), since terrain identities belong to Content. */
export type FearTerrainExclusion = (battle: BattleState, position: TilePosition) => boolean;

const FEAR_RADIUS_SQUARED = 10 ** 2;
const FEAR_CONE_RECIPROCAL_COS_SQUARED = 2;
const FEAR_PATH_COST_LIMIT = 5;
const FEAR_OFFSET_SPAN = 0.5;

function isFear(self: Effect): self is FearEffect {
    return self.definition.id === FEAR;
}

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
            battle = reconcileController(battle, self.ref.host, FEAR, true, isFear, refreshFear);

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
            battle = reconcileController(battle, self.ref.host, FEAR, false, isFear, refreshFear);

            return restrict(battle, self, false);
        },
    };
}

export function isFeared(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, { id: FEAR });
}

export const fearImmunity: ImmunityDefinition = immunity("immunity/fear", [FEAR]);

export const fearAnti: AntiDefinition = anti("anti/fear", [FEAR]);
