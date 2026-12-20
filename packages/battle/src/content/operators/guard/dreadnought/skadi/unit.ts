import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createQuickAttack } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { blockedAttack, rebirth } from "../module.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";

export { createRosterEffects } from "./talent.js";

export type Skadi = Operator & ActionCapability<Skadi> & SkillCapability<Skadi>;

export function create(parameters: Parameters): Skadi["definition"] {
    const { attributes, skill, blockedScale } = parameters;
    const normal = createNormal();
    let hooks = blockedScale === null ? Hooks.empty() : blockedAttack(blockedScale);
    if (parameters.rebirth !== null) {
        hooks = rebirth(parameters.rebirth, -3000);
    }

    const base = {
        ...baseUnit(operatorId, { base: "GUARD", sub: "DREADNOUGHT" }, parameters),
        hooks,
    };
    const period = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    if (skill.type === "S1") {
        return {
            ...base,
            action: {
                ...period,
                definitions: [normal.attack],
                select: normal.select,
            },
            skill: { definition: createQuickAttack(skill) },
        };
    }

    const selected = skill.type === "S2" ? createS2(skill, normal) : createS3(skill, normal);

    return {
        ...base,
        action: {
            ...period,
            definitions: [normal.attack, selected.mode.attack],
            select(battle, self) {
                const mode = self.skill.activation?.lifecycle === "ACTIVE" ? selected.mode : normal;

                return mode.select(battle, self);
            },
        },
        skill: { definition: selected.skill },
    };
}

export function createCard({
    attributes: { cost, redeployTime },
    position,
    redeployAdjustment,
}: Parameters) {
    return createOperatorCard({
        cost,
        redeployTime: redeployTime + redeployAdjustment,
        placement: position,
    });
}
