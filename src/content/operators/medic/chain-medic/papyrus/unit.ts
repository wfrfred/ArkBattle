import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Papyrus = Operator & ActionCapability<Papyrus> & SkillCapability<Papyrus>;

function combat(parameters: Parameters): Pick<Papyrus["definition"], "action" | "skill"> {
    const { skill, attributes } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);

    switch (skill.type) {
        case "S1": {
            const enhanced = createS1(parameters, skill);

            return {
                action: { engagementAttack: null, ...period, definitions: [enhanced.action] },
                skill: { definition: enhanced.skill },
            };
        }

        case "S2": {
            const normal = createNormal(parameters);
            const enhanced = createS2(parameters, skill, normal);

            return {
                action: {
                    engagementAttack: null,
                    ...period,
                    definitions: [normal, enhanced.attack],
                    select: enhanced.select,
                },
                skill: { definition: enhanced.skill },
            };
        }
    }
}

export function create(parameters: Parameters): Papyrus["definition"] {
    return {
        ...baseUnit(operatorId, { base: "MEDIC", sub: "CHAIN_MEDIC" }, parameters, "RANGED"),
        ...combat(parameters),
        hooks: Hooks.empty(),
    } satisfies Papyrus["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
