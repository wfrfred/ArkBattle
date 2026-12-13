import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import type { Shifter } from "../../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createWithTalent } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { moduleYHooks } from "../module.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { defenseTalent, hooks } from "./talent.js";

export type Mountain = Operator & Shifter & ActionCapability<Mountain> & SkillCapability<Mountain>;

function combat(parameters: Parameters) {
    const { skill } = parameters;

    switch (skill.type) {
        case "S1":
            return createS1(parameters, skill);

        case "S2":
            return createS2(parameters, skill);

        case "S3":
            return createS3(parameters, skill);
    }
}

export function create(parameters: Parameters): Mountain["definition"] {
    const { attributes } = parameters;
    const selected = combat(parameters);

    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "FIGHTER" }, parameters),
        shifter: { baseForceLevel: { default: 0, min: null, max: null } },
        hooks: hooks(parameters).merge(moduleYHooks(parameters.speed)),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            ...selected.action,
        },
        skill: { definition: selected.skill },
    };
}

export function createCard(parameters: Parameters) {
    return createWithTalent(parameters, defenseTalent(parameters.physique));
}
