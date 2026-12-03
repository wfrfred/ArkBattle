import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as attack from "./action.js";
import { operatorId, type Parameters } from "./parameters.js";
import * as skill from "./skill.js";

export type Indigo = Operator & ActionCapability<Indigo> & SkillCapability<Indigo>;

export function create(parameters: Parameters): Indigo["definition"] {
    const { attributes } = parameters;

    return {
        ...baseUnit(
            operatorId,
            { profession: "CASTER", subProfession: "MYSTIC_CASTER" },
            parameters,
        ),
        hooks: Hooks.empty(),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            ...attack.create(parameters),
        },
        skill: { definition: skill.create(parameters) },
    } satisfies Indigo["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
