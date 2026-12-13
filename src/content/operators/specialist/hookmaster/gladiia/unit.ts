import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { Shifter } from "../../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { hooks } from "./talent.js";

export type Gladiia = Operator & Shifter & ActionCapability<Gladiia> & SkillCapability<Gladiia>;

function combat({ skill, module }: Parameters) {
    switch (skill.type) {
        case "S1":
            return createS1(skill, module);

        case "S2":
            return createS2(skill, module);

        case "S3":
            return createS3(skill, module);
    }
}

export function create(parameters: Parameters): Gladiia["definition"] {
    const { attributes } = parameters;
    const selected = combat(parameters);

    return {
        ...baseUnit(operatorId, { base: "SPECIALIST", sub: "HOOKMASTER" }, parameters),
        shifter: { baseForceLevel: { default: 0, min: null, max: null } },
        hooks: hooks(parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            ...selected.action,
        },
        skill: { definition: selected.skill },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
