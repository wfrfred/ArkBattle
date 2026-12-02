import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { create as attack } from "./action.js";
import { freeAttackSpeed } from "./effect.js";
import { createSkill } from "./skill.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Mousse = Operator & ActionCapability<Mousse> & SkillCapability<Mousse>;

export function create(parameters: Parameters): Mousse["definition"] {
    const { attributes, skill, freeAttackSpeed: speed } = parameters;

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "ARTS_FIGHTER" }, parameters),
        hooks: freeAttackSpeed(speed),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [attack(parameters)],
        },
        skill: { definition: createSkill(skill) },
    } satisfies Mousse["definition"];
}
