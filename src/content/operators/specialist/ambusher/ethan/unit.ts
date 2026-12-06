import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { evasion } from "../trait.js";
import * as attack from "./action.js";
import { operatorId, type Parameters } from "./parameters.js";
import * as skill from "./skill.js";
import { moduleHooks } from "../module.js";

export type Ethan = Operator & ActionCapability<Ethan> & SkillCapability<Ethan>;

export function create(parameters: Parameters): Ethan["definition"] {
    const { attributes, dodgeChance, slowScale } = parameters;

    return {
        ...baseUnit(
            operatorId,
            { profession: "SPECIALIST", subProfession: "AMBUSHER" },
            parameters,
        ),
        hooks: evasion(dodgeChance).merge(moduleHooks(slowScale)),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [attack.create(parameters)],
        },
        skill: { definition: skill.create(parameters.skill) },
    } satisfies Ethan["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
