import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { createS1 } from "./skill.js";
import { talent } from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Melantha = Operator & ActionCapability<Melantha> & SkillCapability<Melantha>;

export type Definition = Melantha["definition"];

export function create(parameters: Parameters): Definition {
    const { attributes } = parameters;

    return {
        ...baseUnit(
            operatorId,
            { base: "GUARD", sub: "DREADNOUGHT" },
            {
                ...parameters,
                range: parameters.attack.range,
            },
            "MELEE",
        ),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            ...createNormal(),
        },
        skill: { definition: createS1(parameters.s1) },
        hooks: talent(parameters.talentBonus),
    };
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
