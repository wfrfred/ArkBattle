import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createQuickAttack } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "../attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2/index.js";
import { sluggishAttachment, sluggishDamage } from "./talent.js";

export type Greyy2 = Operator & ActionCapability<Greyy2> & SkillCapability<Greyy2>;

const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 40,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
    minScale: 0.1,
    maxScale: 1,
};

export function create(parameters: Parameters): Greyy2["definition"] {
    const { attributes, skill, talent } = parameters;
    const normal = createNormal(
        "projectile_chr_greyy2",
        timing,
        parameters.aftershocks,
        talent === null ? undefined : sluggishAttachment(talent),
    );
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    const base = {
        ...baseUnit(operatorId, { base: "SNIPER", sub: "FLINGER" }, parameters),
        hooks: sluggishDamage(parameters.sluggishScale),
    };

    if (skill.type === "S1") {
        return {
            ...base,
            action: { engagementAttack: null, ...period, definitions: [normal] },
            skill: { definition: createQuickAttack(skill) },
        };
    }

    const cast = createS2(skill);

    return {
        ...base,
        action: {
            engagementAttack: null,
            ...period,
            definitions: [normal, cast.action],
            select: (battle, self) => ({
                state: battle,
                value: self.skill.activation === null ? [normal.id] : [],
            }),
        },
        skill: { definition: cast.skill },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
