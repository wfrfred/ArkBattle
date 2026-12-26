import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { Shifter } from "../../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { withStandaloneSupply, type Loadout } from "../../../common/loadout.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "../attack.js";
import { blockedForce, highGroundRefund } from "../module.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { cannonCard } from "./summons/card.js";

export type Weedy = Operator & Shifter & ActionCapability<Weedy> & SkillCapability<Weedy>;

const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 36,
    triggers: [{ type: "RELEASE", offsetTicks: 16 }],
    minScale: 0.1,
    maxScale: 1,
};

function combat({ attributes, skill }: Parameters): Pick<Weedy["definition"], "action" | "skill"> {
    const base = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    if (skill.type === "S1") {
        const program = createS1(skill, timing);

        return {
            action: { ...base, definitions: [program.action] },
            skill: { definition: program.skill },
        };
    }

    const normal = createNormal(timing);
    if (skill.type === "S2") {
        const { opening, attack, definition } = createS2(skill);

        return {
            action: {
                ...base,
                definitions: [normal, opening, attack],
                select: (state, self) => ({
                    state,
                    value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal.id],
                }),
            },
            skill: { definition },
        };
    }

    const { definition, cast } = createS3({ trigger: "MANUAL", skill });

    return {
        action: {
            ...base,
            definitions: [normal, cast],
            select: (state, self) => ({
                state,
                value: self.skill.activation === null ? [normal.id] : [],
            }),
        },
        skill: { definition },
    };
}

export function createLoadout(parameters: Parameters): Loadout<Weedy["definition"]> {
    return {
        unitDefinition: {
            ...baseUnit(operatorId, { base: "SPECIALIST", sub: "PUSH_STROKER" }, parameters),
            shifter: { baseForceLevel: { default: 0, min: null, max: null } },
            ...combat(parameters),
            hooks: highGroundRefund(parameters.refund).merge(blockedForce(parameters.forceBonus)),
        },
        associatedCards: parameters.cannon ? [cannonCard(parameters.cannon, parameters.skill)] : [],
    };
}

export function create(parameters: Parameters): Weedy["definition"] {
    return withStandaloneSupply(createLoadout(parameters));
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
