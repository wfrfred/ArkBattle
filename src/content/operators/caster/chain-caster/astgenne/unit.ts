import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createHooks } from "./talent.js";

export type Astgenne = Operator & ActionCapability<Astgenne> & SkillCapability<Astgenne>;

function combat(parameters: Parameters): Pick<Astgenne["definition"], "action" | "skill"> {
    const { skill, attributes } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);

    switch (skill.type) {
        case "S1": {
            const program = createS1(parameters, skill);

            return {
                action: { engagementAttack: null, ...period, definitions: [program.action] },
                skill: { definition: program.skill },
            };
        }

        case "S2": {
            const normal = createNormal(parameters);
            const program = createS2(parameters, skill, normal);

            return {
                action: {
                    engagementAttack: null,
                    ...period,
                    definitions: [normal, program.attack],
                    select: (battle, self) => ({
                        state: battle,
                        value: [
                            self.skill.activation?.lifecycle === "ACTIVE"
                                ? program.attack.id
                                : normal.id,
                        ],
                    }),
                },
                skill: { definition: program.skill },
            };
        }
    }
}

export function create(parameters: Parameters): Astgenne["definition"] {
    return {
        ...baseUnit(operatorId, { base: "CASTER", sub: "CHAIN_CASTER" }, parameters, "RANGED"),
        ...combat(parameters),
        hooks: createHooks(parameters.talent),
    } satisfies Astgenne["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
