import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import * as attack from "./action.js";
import * as skill from "./skill.js";
import { talent } from "./effect.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Melantha = Operator & ActionCapability<Melantha> & SkillCapability<Melantha>;

export type Definition = Melantha["definition"];

export function create(parameters: Parameters): Definition {
    const { attributes } = parameters;

    return {
        ...baseUnit(
            operatorId,
            { profession: "GUARD", subProfession: "DREADNOUGHT" },
            {
                ...parameters,
                range: parameters.attack.range,
            },
        ),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            ...attack.create(),
        },
        skill: { definition: skill.create(parameters.s1) },
        hooks: talent(parameters.talentBonus),
    };
}
