import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createAttack } from "../action.js";
import { blockedAttack } from "../module.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1, createS2 } from "./skill.js";
import { createHooks } from "./talent.js";

export type Specter = Operator & ActionCapability<Specter> & SkillCapability<Specter>;

export function create(parameters: Parameters): Specter["definition"] {
    const { attributes, skill } = parameters;

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "CENTURION" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [
                createAttack({
                    type: "SCALED",
                    beginTicks: 0,
                    durationTicks: 30,
                    triggers: [{ type: "RELEASE", offsetTicks: 13 }],
                    minScale: 0.1,
                    maxScale: 2,
                }),
            ],
        },
        skill: { definition: skill.type === "S1" ? createS1(skill) : createS2(skill) },
        hooks: createHooks(parameters).merge(blockedAttack(parameters.blockedAttackScale)),
    };
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
