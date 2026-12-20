import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import {
    startupExecution,
    type SkillCapability,
} from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { mode } from "../../../../common/mode.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { blockedFragile } from "../module.js";
import { createNormal } from "./attack.js";
import { candlelight } from "./candle.js";
import { burningDamage } from "./delta.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { shieldHooks } from "./shield.js";

export type Viviana = Operator & ActionCapability<Viviana> & SkillCapability<Viviana>;

function combat({
    attributes,
    skill,
}: Parameters): Pick<Viviana["definition"], "action" | "skill"> {
    const base = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    if (skill.type === "S1") {
        const selected = createS1(skill);

        return {
            action: { ...base, definitions: [selected.attack] },
            skill: { definition: selected.skill },
        };
    }

    const normal = createNormal();
    const special = skill.type === "S2" ? createS2(skill, normal.id) : createS3(skill, normal.id);

    return {
        action: {
            ...base,
            definitions: [normal, special.startup, special.attack],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? special.attack.id : normal.id,
                ],
            }),
        },
        skill: { definition: special.skill },
    };
}

export function create(parameters: Parameters): Viviana["definition"] {
    let hooks = blockedFragile("ARTS", parameters.fragile);
    if (parameters.candle !== null) {
        hooks = hooks.merge(candlelight(parameters.candle));
    }
    if (parameters.shield !== null) {
        const { skill } = parameters;
        const activeScale = skill.type === "S3" ? skill.talentScale : null;
        hooks = hooks.merge(shieldHooks(parameters.shield, activeScale));
    }
    if (parameters.burningDamage !== 0) {
        hooks = hooks.merge(burningDamage(parameters.burningDamage));
    }

    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "ARTS_FIGHTER" }, parameters),
        ...combat(parameters),
        ...mode<Viviana>((_battle, self) => {
            const { activation, state } = self.skill;
            if (parameters.skill.type === "S1") {
                return "charged" in state && state.charged === true ? "S1" : null;
            }
            if (
                parameters.skill.type === "S3" &&
                (activation?.lifecycle === "ACTIVE" ||
                    startupExecution(self)?.lifecycle === "ACTIVE")
            ) {
                return "enhanced" in state && state.enhanced === true ? "S3_2" : "S3_1";
            }

            return null;
        }),
        hooks,
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
