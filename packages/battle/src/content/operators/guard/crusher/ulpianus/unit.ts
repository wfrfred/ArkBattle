import { receiving, type ReceivingHook } from "../../../../../core/battle/resource/hp/decrease.js";
import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { Skill, SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import type { Shifter } from "../../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { mode } from "../../../../common/mode.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { moduleHooks } from "../module.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1/index.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3/index.js";
import type { Mode } from "./s3/movement.js";
import { withReturn, type Voyage } from "./s3/card.js";
import { createBloodline, healingHook, type Bloodline } from "./talent.js";

export type Ulpianus = Operator & Shifter & ActionCapability<Ulpianus> & SkillCapability<Ulpianus>;

function combat(
    skill: Parameters["skill"],
    bloodline: Bloodline | null,
    talent: ReceivingHook | null,
) {
    switch (skill.type) {
        case "S1":
            return createS1(skill);

        case "S2":
            return createS2(skill);

        case "S3":
            return createS3(skill, bloodline!, talent!);
    }
}

export function create(parameters: Parameters): Ulpianus["definition"] {
    const { attributes, skill, healing, blood } = parameters;
    const talent = healing && healingHook(healing, skill.type === "S2" ? skill.talentScale : 1);
    const bloodline = blood && createBloodline(blood);
    const hooks = (bloodline?.hooks ?? Hooks.empty()).merge(moduleHooks(parameters.module));
    const selected = combat(skill, bloodline, talent);

    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "CRUSHER" }, parameters),
        ...mode<Ulpianus>((_battle, self) => {
            if (parameters.skill.type !== "S3") {
                return null;
            }

            const { state, activation } = self.skill as Skill<Mode, Voyage>;
            if (state.transit?.type === "BACK") {
                return "S3_Restore";
            }

            return activation?.lifecycle === "ACTIVE" && activation.state.journey
                ? "S3_Respawn_A"
                : null;
        }),
        shifter: { baseForceLevel: { default: 0, min: null, max: null } },
        hooks: talent ? hooks.set(receiving, talent) : hooks,
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            ...selected.action,
        },
        skill: { definition: selected.skill },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position, skill }: Parameters) {
    const base = createOperatorCard({ cost, redeployTime, placement: position });

    return skill.type === "S3" ? withReturn(base) : base;
}
