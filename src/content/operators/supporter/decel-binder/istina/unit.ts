import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "../action.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { hooks } from "./talent.js";

export type Istina = Operator & ActionCapability<Istina> & SkillCapability<Istina>;

function combat(parameters: Parameters): Pick<Istina["definition"], "action" | "skill"> {
    const attack = createNormal(
        "projectile_glassb",
        {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 36,
            triggers: [{ type: "RELEASE", offsetTicks: 13 }],
            minScale: 0.1,
            maxScale: 1,
        },
        parameters.slowTicks,
    );
    const period = actionAttributes(
        parameters.attributes.attackSpeed,
        parameters.attributes.baseAttackTime,
    );
    if (parameters.skill.type === "S1") {
        return {
            action: { engagementAttack: null, ...period, definitions: [attack] },
            skill: { definition: createS1(parameters.skill) },
        };
    }

    const storm = createS2(parameters.skill, parameters.slowTicks, attack);

    return {
        action: {
            engagementAttack: null,
            ...period,
            definitions: [attack, storm.attack],
            select: (state, self) => ({
                state,
                value: self.skill.activation === null ? [attack.id] : [storm.attack.id],
            }),
        },
        skill: { definition: storm.skill },
    };
}

export function create(parameters: Parameters): Istina["definition"] {
    return {
        ...baseUnit(operatorId, { base: "SUPPORTER", sub: "DECEL_BINDER" }, parameters),
        ...combat(parameters),
        hooks: hooks(parameters.talent),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
