import type { Shifter } from "../../../../../core/unit/capability/shifting/index.js";
import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createWithTalent } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { enter, initialDefenses } from "../trait.js";
import { blessing } from "./blessing.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { createSnow, type Snowfall } from "./snow.js";
import { cleanup } from "./summons/unit.js";

export type Pramanix = Operator & Shifter & ActionCapability<Pramanix> & SkillCapability<Pramanix>;

function createMode(parameters: Parameters, snow: Snowfall) {
    const { skill, trait } = parameters;

    switch (skill.type) {
        case "S1":
            return createS1(trait, snow, skill);

        case "S2":
            return createS2(trait, snow, skill);

        case "S3":
            return createS3(parameters, snow, skill);
    }
}

export function create(parameters: Parameters): Pramanix["definition"] {
    const { attributes, trait, skill } = parameters;
    const snow = createSnow(parameters.snow);
    const { actions, attackId, activation } = createMode(parameters, snow);
    const hooks = parameters.blessing ? blessing(parameters.blessing) : Hooks.empty();

    return {
        ...baseUnit(operatorId, { base: "CASTER", sub: "PHALANX_CASTER" }, parameters),
        shifter: { baseForceLevel: { default: 0, min: null, max: null } },
        hooks: skill.type === "S2" ? hooks.merge(cleanup) : hooks,
        skill: {
            definition: {
                id: skill.id,
                sp: skill.sp,
                initialize: (battle) => ({ state: battle, value: {} }),
                onEnter: (battle, host) => snow.install(enter(battle, host, trait), host),
                activation,
            },
        },
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions: actions,
            select: (battle, self) => ({
                state: battle,
                value:
                    attackId !== null && self.skill.activation?.lifecycle === "ACTIVE"
                        ? [attackId]
                        : [],
            }),
        },
    };
}
export function createCard(parameters: Parameters) {
    return createWithTalent(parameters, initialDefenses(parameters.trait));
}
