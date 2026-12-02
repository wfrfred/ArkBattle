import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { create as attack, configuration as attackConfiguration } from "./action.js";
import * as skills from "./skill.js";
import * as dodge from "./dodge.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Jackie = Operator & actions.ActionCapability<Jackie> & SkillCapability<Jackie>;

export function create(parameters: Parameters): Jackie["definition"] {
    const { attributes, skill } = parameters;
    const normal = attack(parameters, false);
    const selected =
        skill.type === "FOCUS"
            ? focus(parameters, normal, skill)
            : {
                  hooks: dodge.createHooks(parameters, null),
                  action: attackConfiguration(normal, null),
                  skill: skills.createJab(skill, normal),
              };

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "FIGHTER" }, parameters),
        hooks: selected.hooks,
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            ...selected.action,
        },
        skill: { definition: selected.skill },
    } satisfies Jackie["definition"];
}

function focus(
    parameters: Parameters,
    normal: ReturnType<typeof attack>,
    skill: Extract<Parameters["skill"], { type: "FOCUS" }>,
) {
    const counter = attack(parameters, true);

    return {
        hooks: dodge.createHooks(parameters, counter),
        action: attackConfiguration(normal, counter),
        skill: skills.createFocus(skill, normal, counter),
    };
}
