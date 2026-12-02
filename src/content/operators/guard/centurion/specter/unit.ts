import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { createAttack } from "../action.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";
import { createHooks } from "./talent.js";

export type Specter = Operator & ActionCapability<Specter> & SkillCapability<Specter>;

export function create(parameters: Parameters): Specter["definition"] {
    const { attributes } = parameters;

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "CENTURION" }, parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [
                createAttack({
                    type: "ATTACK_SPEED",
                    beginTicks: 0,
                    durationTicks: 30,
                    releaseTicks: 13,
                    minScale: 0.1,
                    maxScale: 2,
                }),
            ],
        },
        skill: { definition: createSkill(parameters.skill) },
        hooks: createHooks(parameters),
    };
}
