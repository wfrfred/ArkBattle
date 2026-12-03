import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as action from "./action.js";
import * as skill from "./skill.js";
import * as healing from "./healing.js";
import { create as createRestore } from "./restore.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Chestnut = Operator & ActionCapability<Chestnut> & SkillCapability<Chestnut>;

function combat(parameters: Parameters): Pick<Chestnut["definition"], "action" | "skill"> {
    const period = actionAttributes(
        parameters.attributes.attackSpeed,
        parameters.attributes.baseAttackTime,
    );
    const selected = parameters.skill;
    if (selected.type === "FOCUS") {
        return {
            action: { ...period, definitions: [action.focused(parameters, selected)] },
            skill: { definition: skill.focus(selected) },
        };
    }

    const normal = action.normal(parameters);
    const restore = createRestore(parameters, selected);

    return {
        action: {
            ...period,
            definitions: [normal, restore.action],
            select: (state, self) => ({
                state,
                value: self.skill.activation === null ? [normal.id] : [],
            }),
        },
        skill: { definition: restore.skill },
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
        hooks: healing.outputHooks(parameters),
    } satisfies Chestnut["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
