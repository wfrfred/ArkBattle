import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { rangeSpeed } from "../module.js";

export type Leto = Operator & ActionCapability<Leto> & SkillCapability<Leto>;

function combat(parameters: Parameters): Pick<Leto["definition"], "action" | "skill"> {
    const { attributes, skill, talentSpeed } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    const normal = createNormal(parameters.rangedScale);

    switch (skill.type) {
        case "S1":
            return {
                action: { engagementAttack: null, ...period, definitions: [normal] },
                skill: { definition: createS1(skill, talentSpeed) },
            };

        case "S2": {
            const selected = createS2(skill, talentSpeed, normal);

            return {
                action: {
                    engagementAttack: null,
                    ...period,
                    definitions: [normal, selected.attack],
                    select: (battle, self) => ({
                        state: battle,
                        value: [
                            self.skill.activation?.lifecycle === "ACTIVE"
                                ? selected.attack.id
                                : normal.id,
                        ],
                    }),
                },
                skill: { definition: selected.skill },
            };
        }
    }
}

export function create(parameters: Parameters): Leto["definition"] {
    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "LORD" }, parameters),
        ...combat(parameters),
        hooks: rangeSpeed(parameters.module),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
