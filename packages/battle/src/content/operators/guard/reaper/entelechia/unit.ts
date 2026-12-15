import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createAttack } from "../attack.js";
import { rangeSpeed } from "../module.js";
import { traitHooks } from "../recovery.js";
import { normalTiming } from "./attack.js";
import { passive, sourceMark } from "./effect.js";
import { nonBuffDamage, extraction } from "./extraction.js";
import { replenishment } from "./replenishment.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Entelechia = Operator & ActionCapability<Entelechia> & SkillCapability<Entelechia>;

function combat({
    skill,
    attributes,
    range,
}: Parameters): Pick<Entelechia["definition"], "action" | "skill"> {
    const period = {
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
        engagementAttack: null,
    };
    if (skill.type === "S1") {
        const selected = createS1(skill);

        return {
            action: { ...period, definitions: [selected.action] },
            skill: { definition: selected.skill },
        };
    }

    const normal = createAttack<Entelechia>("normal-attack", normalTiming);
    if (skill.type === "S2") {
        return {
            action: {
                ...period,
                definitions: [normal],
                select: (battle, self) => ({
                    state: battle,
                    value: self.skill.activation?.lifecycle === "ACTIVE" ? [] : [normal.id],
                }),
            },
            skill: { definition: createS2(skill, normal.id) },
        };
    }

    const selected = createS3(skill, normal.id, range);

    return {
        action: {
            ...period,
            definitions: [normal, selected.attack, selected.startup],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? selected.attack.id : normal.id,
                ],
            }),
        },
        skill: { definition: selected.skill },
    };
}

export function create(parameters: Parameters): Entelechia["definition"] {
    let hooks = traitHooks(parameters.healing, nonBuffDamage)
        .merge(rangeSpeed(parameters.rangeSpeed))
        .merge(passive(sourceMark));
    if (parameters.extraction !== null) {
        hooks = hooks.merge(extraction(parameters.extraction));
    }
    if (parameters.replenishment !== null) {
        hooks = hooks.merge(replenishment(parameters.replenishment));
    }

    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "REAPER" }, parameters),
        ...combat(parameters),
        hooks,
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
