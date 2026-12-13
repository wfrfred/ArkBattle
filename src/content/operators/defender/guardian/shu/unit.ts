import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createMeleeAttack } from "../../../common/attack.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { firstAid } from "../first-aid.js";
import { moduleHooks } from "../module.js";
import { attackTiming, healingTiming } from "./attack.js";
import { createFarm } from "./farm.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3/index.js";
import { fourSeasons } from "./talent.js";

export { createRosterEffects } from "./talent.js";

export type Shu = Operator & ActionCapability<Shu> & SkillCapability<Shu>;

export function create(parameters: Parameters): Shu["definition"] {
    const { attributes, skill, seasons } = parameters;
    const fields = parameters.farm === null ? null : createFarm(parameters.farm);
    const base = {
        ...baseUnit(operatorId, { base: "DEFENDER", sub: "GUARDIAN" }, parameters),
        hooks: moduleHooks(parameters.module)
            .merge(fields?.hooks ?? Hooks.empty())
            .merge(fourSeasons(seasons)),
    };
    const period = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    if (skill.type === "S1") {
        const aid = firstAid<Shu>(skill, attackTiming, healingTiming);

        return {
            ...base,
            action: { ...period, definitions: [aid.action] },
            skill: { definition: aid.skill },
        };
    }
    if (fields === null) {
        throw new TypeError("Shu S2 and S3 require the farming talent");
    }

    const normal = createMeleeAttack({
        id: "normal-attack",
        damageType: "PHYSICAL",
        timing: attackTiming,
    });
    const {
        opening,
        attack,
        skill: definition,
    } = skill.type === "S2"
        ? createS2(skill, normal.id, fields)
        : createS3(skill, normal.id, fields.farm.cross);

    return {
        ...base,
        action: {
            ...period,
            definitions: [normal, opening, attack],
            select: (battle, self) => ({
                state: battle,
                value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal.id],
            }),
        },
        skill: { definition },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
