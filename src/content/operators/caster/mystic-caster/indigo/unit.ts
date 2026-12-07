import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createS1 } from "./s1.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2.js";

export type Indigo = Operator & ActionCapability<Indigo> & SkillCapability<Indigo>;

export function create(parameters: Parameters): Indigo["definition"] {
    const { attributes, skill } = parameters;
    const program = skill.type === "S1" ? createS1(parameters, skill) : createS2(parameters, skill);

    return {
        ...baseUnit(
            operatorId,
            { profession: "CASTER", subProfession: "MYSTIC_CASTER" },
            parameters,
        ),
        hooks: Hooks.empty(),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            ...program.action,
        },
        skill: { definition: program.skill },
    } satisfies Indigo["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
