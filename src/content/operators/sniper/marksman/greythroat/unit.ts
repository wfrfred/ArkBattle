import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { groundSpeed } from "../module.js";
import * as action from "./action.js";
import * as skill from "./skill.js";
import { hooks } from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Greythroat = Operator & ActionCapability<Greythroat> & SkillCapability<Greythroat>;

function createPrograms(parameters: Parameters["skill"]) {
    if (parameters.type === "S1") {
        return action.createS1(parameters);
    }

    const attack = action.createS2();

    return { action: action.configure(attack), skill: skill.createS2(parameters, attack) };
}

export function create(parameters: Parameters): Greythroat["definition"] {
    const programs = createPrograms(parameters.skill);

    return {
        ...baseUnit(operatorId, { profession: "SNIPER", subProfession: "MARKSMAN" }, parameters),
        action: {
            ...actionAttributes(
                parameters.attributes.attackSpeed,
                parameters.attributes.baseAttackTime,
            ),
            ...programs.action,
        },
        skill: { definition: programs.skill },
        hooks: hooks(parameters).merge(groundSpeed(parameters.groundSpeed)),
    };
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
