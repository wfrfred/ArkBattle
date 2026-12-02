import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import * as action from "./action.js";
import * as skill from "./skill.js";
import { hooks } from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Greythroat = Operator & ActionCapability<Greythroat> & SkillCapability<Greythroat>;

export function create(parameters: Parameters): Greythroat["definition"] {
    const normal = action.create(parameters.skill);

    return {
        ...baseUnit(operatorId, { profession: "SNIPER", subProfession: "MARKSMAN" }, parameters),
        action: {
            ...actionAttributes(
                parameters.attributes.attackSpeed,
                parameters.attributes.baseAttackTime,
            ),
            ...action.configure(normal),
        },
        skill: { definition: skill.create(parameters.skill, normal) },
        hooks: hooks(parameters),
    };
}
