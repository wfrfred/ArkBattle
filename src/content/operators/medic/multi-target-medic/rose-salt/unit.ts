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

export type RoseSalt = Operator & ActionCapability<RoseSalt> & SkillCapability<RoseSalt>;

function combat(parameters: Parameters): Pick<RoseSalt["definition"], "action" | "skill"> {
    const { attributes, skill } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);

    switch (skill.type) {
        case "S1": {
            const enhanced = createS1(skill);

            return {
                action: { engagementAttack: null, ...period, definitions: [enhanced.action] },
                skill: { definition: enhanced.skill },
            };
        }

        case "S2": {
            const normal = createNormal();
            const enhanced = createS2(skill, normal);

            return {
                action: {
                    engagementAttack: null,
                    ...period,
                    definitions: [normal, enhanced.attack, enhanced.opening],
                    select: enhanced.select,
                },
                skill: { definition: enhanced.skill },
            };
        }
    }
}
export function create(parameters: Parameters): RoseSalt["definition"] {
    return {
        ...baseUnit(operatorId, { base: "MEDIC", sub: "MULTI_TARGET_MEDIC" }, parameters),
        ...combat(parameters),
        hooks: createHooks(parameters.talent),
    } satisfies RoseSalt["definition"];
}
export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
