import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createHooks } from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Harold = Operator & ActionCapability<Harold> & SkillCapability<Harold>;

function combat(parameters: Parameters): Pick<Harold["definition"], "action" | "skill"> {
    const { attributes, ratio, skill } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    const normal = createNormal(ratio);

    switch (skill.type) {
        case "S1":
            return {
                action: { engagementAttack: null, ...period, definitions: [normal] },
                skill: { definition: createS1(skill) },
            };

        case "S2": {
            const care = createS2(skill, ratio, normal);

            return {
                action: {
                    engagementAttack: null,
                    ...period,
                    definitions: [normal, care.attack, care.opening],
                    select: care.select,
                },
                skill: { definition: care.skill },
            };
        }
    }
}

export function create(parameters: Parameters): Harold["definition"] {
    return {
        ...baseUnit(operatorId, { base: "MEDIC", sub: "WANDERING_MEDIC" }, parameters, "RANGED"),
        ...combat(parameters),
        hooks: createHooks(parameters.resistance),
    } satisfies Harold["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
