import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as action from "./action.js";
import * as skill from "./skill.js";
import { hooks } from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Click = Operator & ActionCapability<Click> & SkillCapability<Click>;

export function create(parameters: Parameters): Click["definition"] {
    const normal = action.create(parameters);

    return {
        ...baseUnit(
            operatorId,
            { profession: "CASTER", subProfession: "MECH_ACCORD_CASTER" },
            parameters,
        ),
        action: {
            ...actionAttributes(
                parameters.attributes.attackSpeed,
                parameters.attributes.baseAttackTime,
            ),
            definitions: [normal],
        },
        skill: { definition: skill.create(parameters.skill, normal) },
        hooks: hooks(parameters.attackSpeed),
    };
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
