import type { State as BattleState } from "../../../battle/state.js";
import { HIGH_COST_THRESHOLD } from "../../../battlefield/navigation/map.js";
import * as navigation from "../../../battlefield/navigation/query.js";
import type { Ref } from "../../../common/ref.js";
import type { Definition, Effect } from "../../../effect/index.js";
import { Tile, World, type TilePosition } from "../../../geometry/coordinate.js";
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
    ATTRACT,
    canRefresh,
    pathDistance,
    plan,
    reconcileController,
    restrict,
    type InducedMovementHost,
    type InducedRouteState,
} from "./controller.js";

export interface AttractState extends InducedRouteState {
    readonly target: TilePosition;
}

export type AttractEffect = Effect<AttractState, InducedMovementHost>;

export type AttractDefinition = Definition<AttractState, InducedMovementHost>;

function isAttract(self: Effect): self is AttractEffect {
    return self.definition.id === ATTRACT;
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

            battle = reconcileController(
                battle,
                self.ref.host,
                ATTRACT,
                true,
                isAttract,
                refreshAttract,
            );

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
            battle = reconcileController(
                battle,
                self.ref.host,
                ATTRACT,
                false,
                isAttract,
                refreshAttract,
            );

            return restrict(battle, self, false);
        },
    };
}

export function isAttracted(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, { id: ATTRACT });
}

export const attractImmunity: ImmunityDefinition = immunity("immunity/attract", [ATTRACT]);

export const attractAnti: AntiDefinition = anti("anti/attract", [ATTRACT]);
