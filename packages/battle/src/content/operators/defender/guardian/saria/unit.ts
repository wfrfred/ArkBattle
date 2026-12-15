import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createMeleeAttack } from "../../../common/attack.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { firstAid } from "../first-aid.js";
import { moduleHooks } from "../module.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { poweredSuit, restoreSp } from "./talent.js";

export type Saria = Operator & ActionCapability<Saria> & SkillCapability<Saria>;

const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 35,
    minScale: 0.1,
    maxScale: 1,
    triggers: [{ type: "RELEASE", offsetTicks: 17 }],
};

function combat({ attributes, skill }: Parameters): Pick<Saria["definition"], "action" | "skill"> {
    const period = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    if (skill.type === "S1") {
        const aid = firstAid<Saria>(skill, timing, timing);

        return {
            action: { ...period, definitions: [aid.action] },
            skill: { definition: aid.skill },
        };
    }

    const normal = createMeleeAttack({ id: "normal-attack", damageType: "PHYSICAL", timing });
    if (skill.type === "S2") {
        const { cast, skill: definition } = createS2(skill);

        return {
            action: {
                ...period,
                definitions: [normal, cast],
                select: (battle, self) => ({
                    state: battle,
                    value: self.skill.activation === null ? [normal.id] : [],
                }),
            },
            skill: { definition },
        };
    }

    const { pulse, skill: definition } = createS3(skill, normal.id);

    return {
        action: {
            ...period,
            definitions: [normal, pulse],
            select: (battle, self) => ({
                state: battle,
                value: [self.skill.activation?.lifecycle === "ACTIVE" ? pulse.id : normal.id],
            }),
        },
        skill: { definition },
    };
}

export function create(parameters: Parameters): Saria["definition"] {
    return {
        ...baseUnit(operatorId, { base: "DEFENDER", sub: "GUARDIAN" }, parameters),
        ...combat(parameters),
        hooks: moduleHooks(parameters.module)
            .merge(poweredSuit(parameters.suit))
            .merge(restoreSp(parameters.recovery)),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
