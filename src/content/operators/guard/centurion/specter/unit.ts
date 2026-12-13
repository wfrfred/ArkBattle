import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createWithTalent } from "../../../common/card.js";
import { createAttackUp } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "../action.js";
import { blockedAttack } from "../module.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2.js";
import { createHooks, regeneration } from "./talent.js";

export type Specter = Operator & ActionCapability<Specter> & SkillCapability<Specter>;

export function create(parameters: Parameters): Specter["definition"] {
    const { attributes, skill } = parameters;

    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "CENTURION" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [
                createNormal({
                    type: "SCALED",
                    beginTicks: 0,
                    durationTicks: 30,
                    triggers: [{ type: "RELEASE", offsetTicks: 13 }],
                    minScale: 0.1,
                    maxScale: 2,
                }),
            ],
        },
        skill: { definition: skill.type === "S1" ? createAttackUp(skill) : createS2(skill) },
        hooks: createHooks(parameters.abyssalDamageScale).merge(
            blockedAttack(parameters.blockedAttackScale),
        ),
    };
}

export function createCard(parameters: Parameters) {
    return createWithTalent(parameters, regeneration(parameters));
}
