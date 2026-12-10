import { update as updateUnit } from "../../unit/operations.js";
import type { Definition } from "../../effect/definition.js";
import type { Unit } from "../../unit/unit.js";
import * as skill from "../../unit/capability/skill/capability.js";
import type {
    ActivationRestriction,
    RecoveryRestriction,
} from "../../unit/capability/skill/restriction.js";
import { optional } from "../../unit/change.js";

export const blockSkillActivationRestriction: ActivationRestriction = { allows: () => false };

export const spRecoveryRestriction: RecoveryRestriction = { allows: () => false };

export type BlockSkillActivationDefinition = Definition<object, Unit>;

export const blockSkillActivation: BlockSkillActivationDefinition = {
    id: "control/block-skill-activation",
    group: null,
    initialize: () => ({}),
    onEnable(state, self) {
        return updateUnit(
            state,
            self.ref.host,
            optional(
                skill.hasSkill,
                skill.setRestriction("activationRestrictions", {
                    id: `@effect/${self.id}/block-skill-activation`,
                    value: blockSkillActivationRestriction,
                    group: null,
                }),
            ),
        );
    },
    onDisable(state, self) {
        return updateUnit(
            state,
            self.ref.host,
            optional(
                skill.hasSkill,
                skill.removeRestriction(
                    "activationRestrictions",
                    `@effect/${self.id}/block-skill-activation`,
                ),
            ),
        );
    },
};

export type BlockSpRecoveryDefinition = Definition<object, Unit>;

export const blockSpRecovery: BlockSpRecoveryDefinition = {
    id: "control/block-sp-recovery",
    group: null,
    initialize: () => ({}),
    onEnable(state, self) {
        return updateUnit(
            state,
            self.ref.host,
            optional(
                skill.hasSkill,
                skill.setRestriction("recoveryRestrictions", {
                    id: `@effect/${self.id}/sp-recovery`,
                    value: spRecoveryRestriction,
                    group: null,
                }),
            ),
        );
    },
    onDisable(state, self) {
        return updateUnit(
            state,
            self.ref.host,
            optional(
                skill.hasSkill,
                skill.removeRestriction("recoveryRestrictions", `@effect/${self.id}/sp-recovery`),
            ),
        );
    },
};
