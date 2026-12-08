import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { burstDamage } from "../module.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { palsyingDamage, talentHooks } from "./talent.js";

export type Christ = Operator & ActionCapability<Christ> & SkillCapability<Christ>;

function combat(parameters: Parameters): Pick<Christ["definition"], "action" | "skill"> {
    const { attributes, skill } = parameters;
    const normal = createNormal();
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);

    switch (skill.type) {
        case "S1": {
            const selected = createS1(skill, normal);

            return {
                action: {
                    engagementAttack: null,
                    ...period,
                    definitions: [normal, selected.attack],
                    select: (battle, self) => ({
                        state: battle,
                        value: [self.skill.activation === null ? normal.id : selected.attack.id],
                    }),
                },
                skill: { definition: selected.skill },
            };
        }

        case "S2": {
            const selected = createS2(skill, normal);

            return {
                action: {
                    engagementAttack: null,
                    ...period,
                    definitions: [normal, selected.action],
                    select: (battle, self) => ({
                        state: battle,
                        value: self.skill.activation === null ? [normal.id] : [],
                    }),
                },
                skill: { definition: selected.skill },
            };
        }
    }
}

export function create(parameters: Parameters): Christ["definition"] {
    return {
        ...baseUnit(operatorId, { base: "CASTER", sub: "PRIMAL_CASTER" }, parameters),
        ...combat(parameters),
        hooks: talentHooks(parameters.talent)
            .merge(palsyingDamage(parameters.palsyingBonus))
            .merge(burstDamage(parameters.burstScale)),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
