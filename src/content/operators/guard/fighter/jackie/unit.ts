import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as attack from "./action.js";
import * as skills from "./skill.js";
import * as dodge from "./dodge.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Jackie = Operator & actions.ActionCapability<Jackie> & SkillCapability<Jackie>;

export function create(parameters: Parameters): Jackie["definition"] {
    const { attributes, skill } = parameters;
    const selected = skill.type === "FOCUS" ? focus(parameters, skill) : jab(parameters, skill);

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

function jab(parameters: Parameters, skill: Extract<Parameters["skill"], { type: "JAB" }>) {
    const selected = attack.createJab(skill);

    return {
        hooks: dodge.createHooks(parameters, null),
        action: { definitions: [selected.action] },
        skill: selected.skill,
    };
}

function focus(parameters: Parameters, skill: Extract<Parameters["skill"], { type: "FOCUS" }>) {
    const normal = attack.createNormal();
    const counter = attack.createCounter(skill);

    return {
        hooks: dodge.createHooks(parameters, counter),
        action: {
            definitions: [normal, counter],
            select: (state, unit) => ({
                state,
                value: unit.skill.activation !== null ? [] : [normal.id],
            }),
        } satisfies Pick<actions.CapabilityDefinition<Jackie>, "definitions" | "select">,
        skill: skills.createFocus(skill, normal, counter),
    };
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
