import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { attackHealing } from "../trait.js";
import { lowHpShelter } from "../module.js";
import { berserkHooks, coldBloodHooks } from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Utage = Operator & ActionCapability<Utage> & SkillCapability<Utage>;

function combat(skill: Parameters["skill"]) {
    if (skill.type === "S2") {
        return createS2(skill);
    }

    const attack = createNormal();

    return { attack, skill: createS1(skill, attack) };
}

export function create(parameters: Parameters) {
    const { attributes, skill } = parameters;
    const selected = combat(skill);

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "SOLOBLADE" }, parameters),
        hooks: attackHealing(parameters.heal)
            .merge(berserkHooks(parameters.berserk))
            .merge(lowHpShelter(parameters.shelter))
            .merge(coldBloodHooks(parameters.coldBlood)),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [selected.attack],
        },
        skill: { definition: selected.skill },
    } satisfies Utage["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
