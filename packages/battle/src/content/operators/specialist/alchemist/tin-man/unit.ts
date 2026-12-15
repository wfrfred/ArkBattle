import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { alcX } from "../module.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";

export type Tinman = Operator & ActionCapability<Tinman> & SkillCapability<Tinman>;

function combat({
    skill,
    talent,
    attributes,
}: Parameters): Pick<Tinman["definition"], "action" | "skill"> {
    const common = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };

    switch (skill.type) {
        case "S1": {
            const selected = createS1(skill, talent);

            return {
                action: { ...common, definitions: [selected.action] },
                skill: { definition: selected.skill },
            };
        }

        case "S2": {
            const normal = createNormal();
            const selected = createS2(skill, talent, normal);

            return {
                action: {
                    ...common,
                    definitions: [normal, selected.action],
                    select: (state, self) => ({
                        state,
                        value: self.skill.activation === null ? [normal.id] : [],
                    }),
                },
                skill: { definition: selected.skill },
            };
        }
    }
}

export function create(parameters: Parameters): Tinman["definition"] {
    return {
        ...baseUnit(operatorId, { base: "SPECIALIST", sub: "ALCHEMIST" }, parameters),
        ...combat(parameters),
        hooks: alcX(parameters.moduleRecovery),
    } satisfies Tinman["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
