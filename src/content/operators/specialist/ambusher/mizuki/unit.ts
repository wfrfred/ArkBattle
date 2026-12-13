import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { moduleHooks } from "../module.js";
import { evasion } from "../trait.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { countertransference, killRecovery } from "./talent.js";

export type Mizuki = Operator & ActionCapability<Mizuki> & SkillCapability<Mizuki>;

function combat({ skill, trauma, range }: Parameters) {
    switch (skill.type) {
        case "S1": {
            const selected = createS1(skill, trauma);

            return { action: { definitions: [selected.action] }, skill: selected.skill };
        }

        case "S2":
            return createS2(skill, trauma);

        case "S3":
            return createS3(skill, trauma, range);
    }
}

export function create(parameters: Parameters): Mizuki["definition"] {
    const { attributes, dodgeChance, slowScale, healRatio } = parameters;
    const selected = combat(parameters);

    return {
        ...baseUnit(operatorId, { base: "SPECIALIST", sub: "AMBUSHER" }, parameters),
        hooks: evasion(dodgeChance)
            .merge(moduleHooks("mizuki/module-slow", slowScale))
            .merge(countertransference(parameters.countertransference))
            .merge(killRecovery(healRatio)),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            ...selected.action,
        },
        skill: { definition: selected.skill },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
