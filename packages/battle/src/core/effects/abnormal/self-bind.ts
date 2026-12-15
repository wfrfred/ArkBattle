import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import type { Definition } from "../../effect/definition.js";
import type { Restriction } from "../../restriction.js";
import * as facing from "../../unit/capability/facing/capability.js";
import * as locomotion from "../../unit/capability/locomotion/capability.js";
import { compose, optional } from "../../unit/change.js";
import { update as updateUnit } from "../../unit/operations.js";
import type { Unit } from "../../unit/unit.js";
import { hasEffectiveEffect } from "./rules.js";

export type SelfBindDefinition = Definition<object, Unit>;

const selfBindRestriction: Restriction<unknown> = { allows: () => false };

export const selfBind: SelfBindDefinition = {
    id: "control/self-bind",
    group: null,
    initialize: () => ({}),
    onEnable(state, self) {
        const entry = {
            id: `@effect/${self.id}/self-bind`,
            group: null,
            value: selfBindRestriction,
        };

        return updateUnit(
            state,
            self.ref.host,
            compose(
                optional(locomotion.hasLocomotion, locomotion.setRestriction(entry)),
                optional(facing.hasFacing, facing.setRestriction(entry)),
            ),
        );
    },
    onDisable(state, self) {
        const id = `@effect/${self.id}/self-bind`;

        return updateUnit(
            state,
            self.ref.host,
            compose(
                optional(locomotion.hasLocomotion, locomotion.removeRestriction(id)),
                optional(facing.hasFacing, facing.removeRestriction(id)),
            ),
        );
    },
};

export function isSelfBound(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, selfBind);
}
