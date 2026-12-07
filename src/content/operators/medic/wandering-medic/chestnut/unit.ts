import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { outputHooks } from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Chestnut = Operator & ActionCapability<Chestnut> & SkillCapability<Chestnut>;

function combat(
    parameters: Parameters,
): Pick<Chestnut["definition"], "action" | "skill" | "hooks"> {
    const period = actionAttributes(
        parameters.attributes.attackSpeed,
        parameters.attributes.baseAttackTime,
    );
    const selected = parameters.skill;
    if (selected.type === "S2") {
        const focus = createS2(parameters, selected);

        return {
            action: { engagementAttack: null, ...period, definitions: [focus.action] },
            skill: { definition: focus.skill },
            hooks: outputHooks(parameters.groundScale),
        };
    }

    const normal = createNormal(parameters);
    const restore = createS1(parameters, selected);

    return {
        action: {
            engagementAttack: null,
            ...period,
            definitions: [normal, restore.action],
            select: (state, self) => ({
                state,
                value: self.skill.activation === null ? [normal.id] : [],
            }),
        },
        skill: { definition: restore.skill },
        hooks: restore.hooks,
    };
}

export function create(parameters: Parameters) {
    return {
        ...baseUnit(
            operatorId,
            { profession: "MEDIC", subProfession: "WANDERING_MEDIC" },
            parameters,
        ),
        ...combat(parameters),
    } satisfies Chestnut["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
