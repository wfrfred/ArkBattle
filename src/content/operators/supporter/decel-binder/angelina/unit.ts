import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createAttackUp } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "../action.js";
import { contactRecoverySpeed } from "../module.js";
import { idleHooks, mode } from "./mode.js";
import { operatorId, type Parameters } from "./parameters.js";
import { hooks } from "./talent.js";

export type Angelina = Operator & ActionCapability<Angelina> & SkillCapability<Angelina>;

export function create(parameters: Parameters): Angelina["definition"] {
    const { attributes, skill, slowTicks } = parameters;
    const base = baseUnit(operatorId, { base: "SUPPORTER", sub: "DECEL_BINDER" }, parameters);
    const action = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    const talents = hooks(parameters).merge(contactRecoverySpeed(parameters.recoverySpeed));
    if (skill.type === "S1") {
        const attack = createNormal(
            "projectile_aglina",
            {
                type: "SCALED",
                beginTicks: 0,
                durationTicks: 40,
                triggers: [{ type: "RELEASE", offsetTicks: 19 }],
                minScale: 0.1,
                maxScale: 1,
            },
            slowTicks,
        );

        return {
            ...base,
            action: { ...action, definitions: [attack] },
            skill: { definition: createAttackUp(skill, "AUTO") },
            hooks: talents,
        };
    }

    const combat = mode(skill, slowTicks);

    return {
        ...base,
        action: { ...action, ...combat.action },
        skill: combat.skill,
        hooks: talents.merge(idleHooks),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
