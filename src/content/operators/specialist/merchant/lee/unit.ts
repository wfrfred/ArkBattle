import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { Shifter } from "../../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import type { Operator } from "../../../common/unit.js";
import * as trait from "../trait.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { charmFees, duel } from "./talent.js";

export type Lee = Operator & Shifter & ActionCapability<Lee> & SkillCapability<Lee>;

function combat({ skill, range }: Parameters) {
    switch (skill.type) {
        case "S1":
            return { skill: createS1(skill), action: { definitions: [createNormal()] } };

        case "S2":
            return createS2(skill);

        case "S3":
            return createS3(skill, range);
    }
}

export function create(parameters: Parameters): Lee["definition"] {
    const { attributes, trait: merchant, charm } = parameters;
    const fees = charm === null ? trait.fees(merchant) : charmFees(merchant, charm);
    const selected = combat(parameters);

    return {
        ...trait.merchant(operatorId, parameters),
        shifter: { baseForceLevel: { default: 0, min: null, max: null } },
        hooks: fees.merge(trait.growthBonus(merchant.growth)).merge(duel(parameters.duel)),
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
