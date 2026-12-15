import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { artsDamage } from "../module.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createTalent } from "./talent.js";
import { createS2 } from "./s2.js";

export type Lappland = Operator & ActionCapability<Lappland> & SkillCapability<Lappland>;

function combat(parameters: Parameters): Pick<Lappland["definition"], "action" | "skill"> {
    const { attributes, skill } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    const talent = createTalent(parameters);
    const normal = createNormal(parameters.rangedScale, talent);

    switch (skill.type) {
        case "S1":
            return {
                action: { engagementAttack: null, ...period, definitions: [normal] },
                skill: { definition: createS1(skill) },
            };

        case "S2": {
            const wolves = createS2(skill, normal, talent);

            return {
                action: {
                    engagementAttack: null,
                    ...period,
                    definitions: [normal, wolves.attack],
                    select: (battle, self) => ({
                        state: battle,
                        value: [
                            self.skill.activation?.lifecycle === "ACTIVE"
                                ? wolves.attack.id
                                : normal.id,
                        ],
                    }),
                },
                skill: { definition: wolves.skill },
            };
        }
    }
}

export function create(parameters: Parameters): Lappland["definition"] {
    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "LORD" }, parameters),
        ...combat(parameters),
        hooks: artsDamage(parameters.artsScale),
    } satisfies Lappland["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
