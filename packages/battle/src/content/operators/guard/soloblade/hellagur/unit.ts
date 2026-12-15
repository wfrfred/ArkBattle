import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { lastStand, lowHpShelter } from "../module.js";
import { berserkHooks } from "../talent.js";
import { attackHealing } from "../trait.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { regeneration } from "./talent.js";

export type Hellagur = Operator & ActionCapability<Hellagur> & SkillCapability<Hellagur>;

function combat({
    attributes,
    skill,
}: Parameters): Pick<Hellagur["definition"], "action" | "skill"> {
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S1") {
        const selected = createS1(skill);

        return {
            action: { ...period, engagementAttack: null, definitions: [selected.action] },
            skill: { definition: selected.skill },
        };
    }

    const normal = createNormal();
    const selected = skill.type === "S2" ? createS2(skill, normal.id) : createS3(skill, normal.id);

    return {
        action: {
            ...period,
            engagementAttack: null,
            definitions: [normal, selected.attack],
            select: selected.select,
        },
        skill: { definition: selected.skill },
    };
}

export function create(parameters: Parameters): Hellagur["definition"] {
    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "SOLOBLADE" }, parameters),
        ...combat(parameters),
        hooks: attackHealing(parameters.heal, null)
            .merge(berserkHooks(parameters.berserk))
            .merge(regeneration(parameters.recovery))
            .merge(lowHpShelter(parameters.shelter))
            .merge(lastStand(parameters.lastStand)),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
