import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "../action.js";
import { contactRecoverySpeed } from "../module.js";
import { idleHooks } from "./mode.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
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
            skill: { definition: createS1(skill) },
            hooks: talents,
        };
    }

    const combat = skill.type === "S2" ? createS2(skill, slowTicks) : createS3(skill, slowTicks);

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
