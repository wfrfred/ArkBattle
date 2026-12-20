import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { mode } from "../../../../common/mode.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { burstDamage, burstSpRecovery } from "../module.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { ignition } from "./ignition.js";
import { rebornMode, rekindle } from "./rekindle.js";

export type Blaze = Operator & ActionCapability<Blaze> & SkillCapability<Blaze>;

function combat({ attributes, skill }: Parameters): Pick<Blaze["definition"], "action" | "skill"> {
    const normal = createNormal();
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S1") {
        const selected = createS1(skill, normal);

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

    const selected = skill.type === "S2" ? createS2(skill, normal) : createS3(skill, normal);

    return {
        action: {
            engagementAttack: null,
            ...period,
            definitions: [normal, selected.action, selected.opening],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? selected.action.id : normal.id,
                ],
            }),
        },
        skill: { definition: selected.skill },
    };
}
export function create(parameters: Parameters): Blaze["definition"] {
    return {
        ...baseUnit(operatorId, { base: "CASTER", sub: "PRIMAL_CASTER" }, parameters),
        ...combat(parameters),
        ...mode<Blaze>(rebornMode),
        hooks: burstDamage(parameters.burstScale)
            .merge(burstSpRecovery(parameters.spRecovery))
            .merge(ignition(parameters.ignition))
            .merge(rekindle(parameters.rekindle)),
    };
}
export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
