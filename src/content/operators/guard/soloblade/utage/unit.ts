import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { create as attack } from "./action.js";
import { create as createSkill } from "./skill.js";
import { attackHealing } from "../trait.js";
import { lowHpShelter } from "../module.js";
import { berserkHooks, coldBloodHooks } from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Utage = Operator & ActionCapability<Utage> & SkillCapability<Utage>;

export function create(parameters: Parameters) {
    const { attributes } = parameters;
    const normal = attack(parameters);

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "SOLOBLADE" }, parameters),
        hooks: attackHealing(parameters.heal)
            .merge(berserkHooks(parameters.berserk))
            .merge(lowHpShelter(parameters.shelter))
            .merge(coldBloodHooks(parameters.coldBlood)),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal],
        },
        skill: { definition: createSkill(parameters.skill, normal) },
    } satisfies Utage["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
