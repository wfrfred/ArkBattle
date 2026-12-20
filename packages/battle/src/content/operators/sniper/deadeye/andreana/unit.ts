import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createAttackUp } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { distanceDamage } from "../module.js";
import { createNormal } from "./attack.js";
import { createS2 } from "./s2.js";
import { operatorId, type Parameters } from "./parameters.js";

export { createRosterEffects } from "./talent.js";

export type Andreana = Operator & ActionCapability<Andreana> & SkillCapability<Andreana>;

function combat(parameters: Parameters): Pick<Andreana["definition"], "action" | "skill"> {
    const { attributes, skill } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    const normal = createNormal();

    switch (skill.type) {
        case "S1":
            return {
                action: { engagementAttack: null, ...period, definitions: [normal] },
                skill: { definition: createAttackUp(skill) },
            };

        case "S2": {
            const restricting = createS2(skill, normal);

            return {
                action: {
                    engagementAttack: null,
                    ...period,
                    definitions: [normal, restricting.attack, restricting.opening],
                    select: restricting.select,
                },
                skill: { definition: restricting.skill },
            };
        }
    }
}

export function create(parameters: Parameters): Andreana["definition"] {
    return {
        ...baseUnit(operatorId, { base: "SNIPER", sub: "DEADEYE" }, parameters),
        ...combat(parameters),
        hooks: distanceDamage(parameters.distance),
    } satisfies Andreana["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
