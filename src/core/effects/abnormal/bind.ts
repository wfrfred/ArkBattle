import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import { update as updateUnit } from "../../unit/operations.js";
import type { Restriction } from "../../restriction.js";
import type { Definition } from "../../effect/definition.js";
import type { Unit } from "../../unit/unit.js";
import * as locomotion from "../../unit/capability/locomotion/capability.js";
import { optional } from "../../unit/change.js";

import {
    hasEffectiveEffect,
    immunity,
    anti,
    type AntiDefinition,
    type ImmunityDefinition,
} from "./rules.js";

export const bindRestriction: Restriction<unknown> = { allows: () => false };

export type BindDefinition = Definition<object, Unit>;

export const bind: BindDefinition = {
    id: "control/bind",
    group: null,
    initialize: () => ({}),
    onEnable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(
                locomotion.hasLocomotion,
                locomotion.setRestriction({
                    id: `@effect/${self.id}/bind`,
                    group: null,
                    value: bindRestriction,
                }),
            ),
        ),
    onDisable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(
                locomotion.hasLocomotion,
                locomotion.removeRestriction(`@effect/${self.id}/bind`),
            ),
        ),
};

export function isBound(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, bind);
}

export const bindImmunity: ImmunityDefinition = immunity("immunity/bind", [bind.id]);

export const bindAnti: AntiDefinition = anti("anti/bind", [bind.id]);
