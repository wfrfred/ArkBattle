import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createAttackUp } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { artsDamage, neuralDamage } from "../module.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createPoison } from "./poison.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { recovery } from "./talent.js";

export type Thorns = Operator & ActionCapability<Thorns> & SkillCapability<Thorns>;

function combat({
    attributes,
    skill,
    rangedScale,
    poison,
}: Parameters): Pick<Thorns["definition"], "action" | "skill"> {
    const period = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    const attach = createPoison(poison);
    const normal = createNormal(rangedScale, attach);

    switch (skill.type) {
        case "S1":
            return {
                action: { ...period, definitions: [normal] },
                skill: { definition: createAttackUp(skill) },
            };

        case "S2": {
            const selected = createS2(
                skill,
                rangedScale,
                poison?.type === "NEURAL" ? null : attach,
            );

            return {
                action: {
                    ...period,
                    definitions: [normal, selected.attack],
                    select: (battle) => ({ state: battle, value: [normal.id] }),
                },
                skill: { definition: selected.skill },
            };
        }

        case "S3": {
            const selected = createS3(skill, attach);

            return {
                action: {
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

export function create(parameters: Parameters): Thorns["definition"] {
    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "LORD" }, parameters),
        ...combat(parameters),
        hooks: artsDamage(parameters.artsScale)
            .merge(neuralDamage(parameters.neuralRatio))
            .merge(recovery(parameters.recovery)),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
