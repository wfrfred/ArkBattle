import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { evasion } from "../trait.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { moduleHooks } from "../module.js";

export type Ethan = Operator & ActionCapability<Ethan> & SkillCapability<Ethan>;

export function create(parameters: Parameters): Ethan["definition"] {
    const { attributes, dodgeChance, slowScale, skill, talent } = parameters;
    const selected = skill.type === "S1" ? createS1(skill, talent) : createS2(skill, talent);

    return {
        ...baseUnit(
            operatorId,
            { profession: "SPECIALIST", subProfession: "AMBUSHER" },
            parameters,
        ),
        hooks: evasion(dodgeChance).merge(moduleHooks(slowScale)),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [selected.action],
        },
        skill: { definition: selected.skill },
    } satisfies Ethan["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
