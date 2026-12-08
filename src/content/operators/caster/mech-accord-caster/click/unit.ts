import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { hooks } from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Click = Operator & ActionCapability<Click> & SkillCapability<Click>;

export function create(parameters: Parameters): Click["definition"] {
    const { skill } = parameters;
    const program = skill.type === "S1" ? createS1(parameters, skill) : createS2(parameters, skill);

    return {
        ...baseUnit(
            operatorId,
            { base: "CASTER", sub: "MECH_ACCORD_CASTER" },
            parameters,
            "RANGED",
        ),
        action: {
            engagementAttack: null,
            ...actionAttributes(
                parameters.attributes.attackSpeed,
                parameters.attributes.baseAttackTime,
            ),
            definitions: [program.action],
        },
        skill: { definition: program.skill },
        hooks: hooks(parameters.attackSpeed),
    };
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
