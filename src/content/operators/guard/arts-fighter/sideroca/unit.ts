import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { blockedArtsFragile } from "../module.js";
import { createNormal } from "./attack.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createHooks } from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Sideroca = Operator & ActionCapability<Sideroca> & SkillCapability<Sideroca>;

function combat(parameters: Parameters): Pick<Sideroca["definition"], "action" | "skill"> {
    const { attributes, skill } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    const normal = createNormal();

    switch (skill.type) {
        case "S1":
            return {
                action: { engagementAttack: null, ...period, definitions: [normal] },
                skill: { definition: createS1(skill) },
            };

        case "S2": {
            const special = createS2(skill, normal.id);

            return {
                action: {
                    engagementAttack: null,
                    ...period,
                    definitions: [normal, special.attack],
                    select: (battle, self) => ({
                        state: battle,
                        value: [
                            self.skill.activation?.lifecycle === "ACTIVE"
                                ? special.attack.id
                                : normal.id,
                        ],
                    }),
                },
                skill: { definition: special.skill },
            };
        }
    }
}

export function create(parameters: Parameters): Sideroca["definition"] {
    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "ARTS_FIGHTER" }, parameters),
        ...combat(parameters),
        hooks: createHooks(parameters.talent).merge(blockedArtsFragile(parameters.fragile)),
    } satisfies Sideroca["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
