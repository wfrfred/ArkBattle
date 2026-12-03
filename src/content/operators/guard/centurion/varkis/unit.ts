import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createAttack } from "./action.js";
import { operatorId, type Parameters } from "./parameters.js";
import * as talent from "./talent.js";
import * as shield from "./shield.js";

export type Varkis = Operator & ActionCapability<Varkis> & SkillCapability<Varkis>;

export function create(parameters: Parameters): Varkis["definition"] {
    const { attributes } = parameters;
    const { action: attack, skill } = createAttack(parameters);

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "CENTURION" }, parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [attack],
        },
        skill: { definition: skill },
        hooks: talent.createHooks(parameters).merge(shield.createHooks(parameters.skill)),
    };
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
