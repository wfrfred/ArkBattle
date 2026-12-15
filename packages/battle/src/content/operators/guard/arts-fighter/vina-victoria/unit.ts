import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createAttack } from "../attack.js";
import { blockedFragile, freeAttackSpeed } from "../module.js";
import { normalTiming } from "./attack.js";
import { createAura } from "./aura.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2, recovery } from "./s2.js";
import { createS3 } from "./s3.js";
import { firstHit, trembleBonus } from "./talent.js";

export type VinaVictoria = Operator &
    ActionCapability<VinaVictoria> &
    SkillCapability<VinaVictoria>;

function combat({
    attributes,
    skill,
    area,
    range,
}: Parameters): Pick<VinaVictoria["definition"], "action" | "skill"> {
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S1") {
        const selected = createS1(skill);

        return {
            action: { ...period, engagementAttack: null, definitions: [selected.action] },
            skill: { definition: selected.skill },
        };
    }

    const normal = createAttack("normal-attack", normalTiming);
    const selected =
        skill.type === "S2" ? createS2(skill, normal.id, range) : createS3(skill, normal.id, area);

    return {
        action: {
            ...period,
            engagementAttack: null,
            definitions: [normal, selected.opening, selected.attack],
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

export function create(parameters: Parameters): VinaVictoria["definition"] {
    const { aura, area, skill } = parameters;
    const recoveryBonus = skill.type === "S2" ? recovery(skill) : null;

    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "ARTS_FIGHTER" }, parameters),
        ...combat(parameters),
        hooks: createAura(aura, area, recoveryBonus)
            .merge(firstHit(parameters.trembleTicks))
            .merge(trembleBonus(parameters.trembleScale))
            .merge(freeAttackSpeed(parameters.freeSpeed))
            .merge(blockedFragile("GENERAL", parameters.fragile)),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
