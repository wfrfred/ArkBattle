import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import { update as updateUnit } from "../../unit/operations.js";
import type { Definition } from "../../effect/definition.js";
import type { Unit } from "../../unit/unit.js";
import * as action from "../../unit/capability/action/capability.js";
import { hasBlockable } from "../../unit/capability/blocking/blockable/blockable.js";
import { optional } from "../../unit/change.js";
import {
    hasEffectiveEffect,
    immunity,
    anti,
    type AntiDefinition,
    type ImmunityDefinition,
} from "./rules.js";

export type TrembleDefinition = Definition<object, Unit>;

export const trembleRestriction: action.Restriction = {
    allows: (_battle, { self, definition }) =>
        !definition.normalAttack || !hasBlockable(self) || self.blockable.relation === null,
};

export const tremble: TrembleDefinition = {
    id: "control/tremble",
    group: null,
    initialize: () => ({}),
    onEnable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(
                action.hasAction,
                action.setRestriction({
                    id: `@effect/${self.id}/tremble`,
                    value: trembleRestriction,
                    group: null,
                }),
            ),
        ),
    onDisable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(action.hasAction, action.removeRestriction(`@effect/${self.id}/tremble`)),
        ),
};

export function isTrembling(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, tremble);
}

export const trembleImmunity: ImmunityDefinition = immunity("immunity/tremble", [tremble.id]);

export const trembleAnti: AntiDefinition = anti("anti/tremble", [tremble.id]);
