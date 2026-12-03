import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as action from "./action.js";
import * as skill from "./skill.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Meteorite = Operator & ActionCapability<Meteorite> & SkillCapability<Meteorite>;

function combat(parameters: Parameters): Pick<Meteorite["definition"], "action" | "skill"> {
    const s = parameters.skill;
    const period = actionAttributes(
        parameters.attributes.attackSpeed,
        parameters.attributes.baseAttackTime,
    );
    if (s.type === "S1") {
        const selected = action.createEnhanced(parameters, s);

        return {
            action: { ...period, definitions: [selected.action] },
            skill: { definition: selected.skill },
        };
    }

    const normal = action.createNormal(parameters);
    const cast = action.createCast(parameters, s);

    return {
        action: {
            ...period,
            definitions: [normal, cast],
            select: (state, self) => ({
                state,
                value: self.skill.activation === null ? [normal.id] : [],
            }),
        },
        skill: { definition: skill.highExplosive(s, normal, cast) },
    };
}

export function create(parameters: Parameters): Meteorite["definition"] {
    return {
        ...baseUnit(
            operatorId,
            { profession: "SNIPER", subProfession: "ARTILLERYMAN" },
            parameters,
        ),
        ...combat(parameters),
        hooks: Hooks.empty(),
    };
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
