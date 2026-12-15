import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createQuickAttack } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { closeRangeAttack } from "../trait.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2.js";

export type Aosta = Operator & ActionCapability<Aosta> & SkillCapability<Aosta>;

function combat(parameters: Parameters): Pick<Aosta["definition"], "action" | "skill"> {
    const { attributes, talent, skill } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    const normal = createNormal(talent);

    switch (skill.type) {
        case "S1":
            return {
                action: { engagementAttack: null, ...period, definitions: [normal] },
                skill: { definition: createQuickAttack(skill) },
            };

        case "S2": {
            const enhanced = createS2(skill, talent, normal);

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

export function create(parameters: Parameters): Aosta["definition"] {
    return {
        ...baseUnit(operatorId, { base: "SNIPER", sub: "SPREADSHOOTER" }, parameters),
        ...combat(parameters),
        hooks: closeRangeAttack(parameters.trait),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
