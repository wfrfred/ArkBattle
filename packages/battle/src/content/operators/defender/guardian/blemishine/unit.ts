import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { moduleHooks } from "../module.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { deploymentRecovery, deploymentSleep, knight, mercy } from "./talent.js";

export type Blemishine = Operator & ActionCapability<Blemishine> & SkillCapability<Blemishine>;

function combat(parameters: Parameters): Pick<Blemishine["definition"], "action" | "skill"> {
    const { attributes, skill } = parameters;
    const period = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    if (skill.type === "S1") {
        const replacement = createS1(skill, parameters.mercy !== null);

        return {
            action: { ...period, definitions: [replacement.action] },
            skill: { definition: replacement.skill },
        };
    }

    const normal = createNormal(false);
    if (skill.type === "S2") {
        const { attack, opening, skill: definition } = createS2(skill, normal.id);

        return {
            action: {
                ...period,
                definitions: [normal, opening, attack],
                select: (battle, self) => ({
                    state: battle,
                    value:
                        self.action.actions.get(opening)!.execution !== null
                            ? []
                            : [
                                  self.skill.activation?.lifecycle === "ACTIVE"
                                      ? attack.id
                                      : normal.id,
                              ],
                }),
            },
            skill: { definition },
        };
    }

    const { attack, healing, skill: definition } = createS3(skill, normal.id);

    return {
        action: {
            ...period,
            definitions: [normal, attack, healing],
            select: (battle, self) => ({
                state: battle,
                value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal.id],
            }),
        },
        skill: { definition },
    };
}

export function create(parameters: Parameters): Blemishine["definition"] {
    return {
        ...baseUnit(operatorId, { base: "DEFENDER", sub: "GUARDIAN" }, parameters),
        ...combat(parameters),
        hooks: moduleHooks(parameters.module)
            .merge(knight(parameters.knight))
            .merge(deploymentRecovery(parameters.deploymentSp))
            .merge(mercy(parameters.mercy))
            .merge(deploymentSleep(parameters.sleepTicks)),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
