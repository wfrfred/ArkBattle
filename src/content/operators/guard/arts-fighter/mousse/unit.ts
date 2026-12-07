import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { freeAttackSpeed } from "../module.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Mousse = Operator & ActionCapability<Mousse> & SkillCapability<Mousse>;

export function create(parameters: Parameters): Mousse["definition"] {
    const { attributes, skill, freeAttackSpeed: speed, doubleChance } = parameters;
    const selected =
        skill.type === "S1"
            ? createS1(skill, doubleChance)
            : { attack: createNormal(doubleChance), skill: createS2(skill) };

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "ARTS_FIGHTER" }, parameters),
        hooks: freeAttackSpeed(speed),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [selected.attack],
        },
        skill: { definition: selected.skill },
    } satisfies Mousse["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
