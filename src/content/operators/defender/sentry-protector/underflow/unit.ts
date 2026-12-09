import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { reveal } from "../module.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { createRangedAttack } from "../attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createTalent } from "./talent.js";

export type Underflow = Operator & ActionCapability<Underflow> & SkillCapability<Underflow>;

export function create(parameters: Parameters): Underflow["definition"] {
    const { attributes, skill } = parameters;
    const attach = createTalent(parameters.talent);
    const normal = createRangedAttack(
        { id: "projectile_chr_udflow", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 36,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 6 }],
        },
        attach,
    );
    const base = {
        ...baseUnit(operatorId, { base: "DEFENDER", sub: "SENTRY_PROTECTOR" }, parameters),
        hooks: reveal(parameters.reveal),
    };
    const action = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };

    if (skill.type === "S1") {
        return {
            ...base,
            action: { ...action, definitions: [normal] },
            skill: { definition: createS1(skill) },
        };
    }

    const programs = createS2(skill, normal, attach);

    return {
        ...base,
        action: {
            ...action,
            definitions: [normal, programs.attack, programs.opening],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? programs.attack.id : normal.id,
                ],
            }),
        },
        skill: { definition: programs.skill },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
