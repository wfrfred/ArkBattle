import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createHooks } from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Jackie = Operator & actions.ActionCapability<Jackie> & SkillCapability<Jackie>;

export function create(parameters: Parameters): Jackie["definition"] {
    const { attributes } = parameters;
    const selected = combat(parameters);

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "FIGHTER" }, parameters),
        hooks: selected.hooks,
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            ...selected.action,
        },
        skill: { definition: selected.skill },
    } satisfies Jackie["definition"];
}

function combat(parameters: Parameters) {
    const { skill } = parameters;
    if (skill.type === "S1") {
        const selected = createS1(skill);

        return {
            hooks: createHooks(parameters, null),
            action: { definitions: [selected.action] },
            skill: selected.skill,
        };
    }

    const selected = createS2(skill);

    return {
        hooks: createHooks(parameters, selected.afterDodge),
        action: selected.action,
        skill: selected.skill,
    };
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
