import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { select } from "../action.js";
import * as action from "./action.js";
import * as skill from "./skill.js";
import { operatorId, type Parameters } from "./parameters.js";
import { hooks } from "./talent.js";

export type Quercus = Operator & ActionCapability<Quercus> & SkillCapability<Quercus>;

export function create(parameters: Parameters): Quercus["definition"] {
    const s = parameters.skill;
    const normal = action.normal();
    const restore =
        s.type === "S1"
            ? action.restore(parameters.healScale, 13, 0)
            : action.restore(parameters.healScale, 25, s.spGain);

    return {
        ...baseUnit(operatorId, { profession: "SUPPORTER", subProfession: "ABJURER" }, parameters),
        action: {
            ...actionAttributes(
                parameters.attributes.attackSpeed,
                parameters.attributes.baseAttackTime,
            ),
            definitions: [normal, restore],
            select: select(normal, restore),
        },
        skill: { definition: skill.create(s, normal, restore) },
        hooks: hooks(parameters),
    };
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
