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
import { createS3 } from "./s3.js";
import { resonance } from "./talent.js";
import { entrance } from "./entrance.js";

export type Mantra = Operator & ActionCapability<Mantra> & SkillCapability<Mantra>;

function combat({ attributes, skill }: Parameters): Pick<Mantra["definition"], "action" | "skill"> {
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S1") {
        const selected = createS1(skill);

        return {
            action: {
                ...period,
                engagementAttack: null,
                definitions: [selected.action],
                select: (battle) => ({ state: battle, value: [selected.action.id] }),
            },
            skill: { definition: selected.skill },
        };
    }

    const normal = createNormal();
    const selected = skill.type === "S2" ? createS2(skill, normal) : createS3(skill, normal);

    return {
        action: {
            ...period,
            engagementAttack: null,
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

export function create(parameters: Parameters): Mantra["definition"] {
    const hooks = burstDamage(parameters.burstScale).merge(
        resonance(parameters.resonance, parameters.skill.type === "S3"),
    );

    return {
        ...baseUnit(operatorId, { base: "CASTER", sub: "PRIMAL_CASTER" }, parameters),
        ...combat(parameters),
        hooks: parameters.markEntrance ? hooks.merge(entrance()) : hooks,
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
