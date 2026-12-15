import type { State as BattleState } from "../../../battle/state.js";
import * as navigation from "../../../battlefield/navigation/query.js";
import type { Ref } from "../../../common/ref.js";
import { forHost, ref as effectRef, setState, type Effect } from "../../../effect/index.js";
import { expired } from "../../../effect/expiration.js";
import { World, type TilePosition, type WorldPosition } from "../../../geometry/coordinate.js";
import { allows } from "../../../restriction.js";
import { compose, optional, ref as unitRef, update, type Unit } from "../../../unit/index.js";
import { blockable, blocker } from "../../../unit/capability/blocking/index.js";
import * as route from "../../../unit/capability/route/index.js";

import { isEffectiveEffect } from "../rules.js";

export type InducedMovementHost = Unit & route.Route;

export interface InducedRouteState {
    readonly context: Ref<route.Context> | null;
}

export const FEAR = "control/fear";

export const ATTRACT = "control/attract";

const PRIORITIES = { [FEAR]: 2, [ATTRACT]: 1 } as const;
const BLOCK_RESTRICTION = { allows: () => false };

export function plan(
    start: TilePosition,
    target: TilePosition | null,
    offset: WorldPosition,
): route.Plan {
    return {
        startPosition: start,
        destination: null,
        checkpoints:
            target === null
                ? []
                : [{ type: "MOVE", position: target, offset, randomizeOffset: false }],
    };
}

export function restrict(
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

/**
 * Each family has one cursor. The selected effect owns the current Route ref; when selection
 * changes, the ref (and therefore the controller identity) is transferred before repathing.
 */
export function reconcileController<S extends InducedRouteState>(
    battle: BattleState,
    host: Ref<InducedMovementHost>,
    id: keyof typeof PRIORITIES,
    force: boolean,
    matches: (self: Effect) => self is Effect<S, InducedMovementHost>,
    refresh: (battle: BattleState, self: Effect<S, InducedMovementHost>) => BattleState,
): BattleState {
    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const family = forHost(battle, host).filter(matches).toArray();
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

    return refresh(battle, latest);
}

function isSelected(
    battle: BattleState,
    self: Effect<InducedRouteState, InducedMovementHost>,
): boolean {
    const unit = self.ref.host.get(battle);

    return unit?.lifecycle === "ACTIVE" && route.activeContext(unit).ref === self.state.context;
}

export function canRefresh(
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

export function pathDistance(
    battle: BattleState,
    self: InducedMovementHost,
    start: TilePosition,
    target: TilePosition,
): number | null {
    return navigation.distance(battle.battlefield.navigation, self.locomotion.mode, start, target);
}
