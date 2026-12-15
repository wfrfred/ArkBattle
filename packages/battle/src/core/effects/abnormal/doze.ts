import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import type { Definition } from "../../effect/definition.js";
import * as action from "../../unit/capability/action/capability.js";
import { optional } from "../../unit/change.js";
import { update } from "../../unit/operations.js";
import type { Unit } from "../../unit/unit.js";
import { hasEffectiveEffect, immunity, type ImmunityDefinition } from "./rules.js";

export type DozeDefinition = Definition<object, Unit>;

const dozeRestriction: action.Restriction = { allows: () => false };

export const doze: DozeDefinition = {
    id: "control/doze",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            optional(
                action.hasAction,
                action.setRestriction({
                    id: `@effect/${self.id}/doze`,
                    group: null,
                    value: dozeRestriction,
                }),
            ),
        ),
    onDisable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            optional(action.hasAction, action.removeRestriction(`@effect/${self.id}/doze`)),
        ),
};

export function isDozing(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, doze);
}

export const dozeImmunity: ImmunityDefinition = immunity("immunity/doze", [doze.id]);
