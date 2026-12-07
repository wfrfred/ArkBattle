import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { normal } from "../action.js";
import { recoverySpeed } from "../module.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2/index.js";
import { operatorId, type Parameters } from "./parameters.js";
import { hooks } from "./talent.js";

export type Podenco = Operator & ActionCapability<Podenco> & SkillCapability<Podenco>;

function combat(parameters: Parameters): Pick<Podenco["definition"], "action" | "skill"> {
    const attack = normal(
        "projectile_chr_podego",
        {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            triggers: [{ type: "RELEASE", offsetTicks: 12 }],
            minScale: 0.1,
            maxScale: 1,
        },
        parameters.slowTicks,
    );
    const period = actionAttributes(
        parameters.attributes.attackSpeed,
        parameters.attributes.baseAttackTime,
    );
    const selected = parameters.skill;
    if (selected.type === "S1") {
        const restore = createS1(selected, attack);

        return {
            action: {
                engagementAttack: null,
                ...period,
                definitions: [attack, restore.action],
                select: (state, self) => ({
                    state,
                    value: self.skill.activation === null ? [attack.id] : [restore.action.id],
                }),
            },
            skill: { definition: restore.skill },
        };
    }

    const cast = createS2(selected);

    return {
        action: {
            engagementAttack: null,
            ...period,
            definitions: [attack, cast.action],
            select: (state, self) => ({
                state,
                value: self.skill.activation === null ? [attack.id] : [],
            }),
        },
        skill: { definition: cast.skill },
    };
}

export function create(parameters: Parameters): Podenco["definition"] {
    return {
        ...baseUnit(
            operatorId,
            { profession: "SUPPORTER", subProfession: "DECEL_BINDER" },
            parameters,
        ),
        ...combat(parameters),
        hooks: hooks(parameters).merge(
            recoverySpeed(parameters.recoverySpeed, parameters.recoveryRange),
        ),
    };
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
