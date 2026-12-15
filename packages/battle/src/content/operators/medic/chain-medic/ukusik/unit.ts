import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createAttack } from "./attack.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2/index.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Ukusik = Operator & ActionCapability<Ukusik> & SkillCapability<Ukusik>;

function combat(parameters: Parameters): Pick<Ukusik["definition"], "action" | "skill"> {
    const { skill, attributes } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    const normal = createAttack(parameters);

    switch (skill.type) {
        case "S1": {
            const enhanced = createS1(parameters, skill, normal);

            return {
                action: {
                    engagementAttack: null,
                    ...period,
                    definitions: [normal, enhanced.opening, enhanced.attack],
                    select: enhanced.select,
                },
                skill: { definition: enhanced.skill },
            };
        }

        case "S2": {
            const enhanced = createS2(parameters, skill);

            return {
                action: {
                    engagementAttack: null,
                    ...period,
                    definitions: [normal, enhanced.action],
                    select: (battle, self) => ({
                        state: battle,
                        value: self.skill.activation?.lifecycle === "ACTIVE" ? [] : [normal.id],
                    }),
                },
                skill: { definition: enhanced.skill },
            };
        }
    }
}

export function create(parameters: Parameters): Ukusik["definition"] {
    return {
        ...baseUnit(operatorId, { base: "MEDIC", sub: "CHAIN_MEDIC" }, parameters),
        ...combat(parameters),
        hooks: Hooks.empty(),
    } satisfies Ukusik["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
