import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { normalAttack } from "../action.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1, createS2 } from "./skill.js";
import { talent } from "./talent.js";

export type Matterhorn = Operator & ActionCapability<Matterhorn> & SkillCapability<Matterhorn>;

export function create(parameters: Parameters) {
    const { attributes, resistanceBonus } = parameters;
    const normal = normalAttack({
        durationTicks: 40,
        maxScale: 2,
        triggers: [{ type: "RELEASE", offsetTicks: 15 }],
    });

    return {
        ...baseUnit(operatorId, { profession: "DEFENDER", subProfession: "PROTECTOR" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal],
        },
        skill: {
            definition:
                parameters.skill.type === "S1"
                    ? createS1(parameters.skill)
                    : createS2(parameters.skill),
        },
        hooks: talent(resistanceBonus),
    } satisfies Matterhorn["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
