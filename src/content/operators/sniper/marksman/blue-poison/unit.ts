import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { groundSpeed } from "../module.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";

export type BluePoison = Operator & ActionCapability<BluePoison> & SkillCapability<BluePoison>;

function createPrograms({ skill, talent }: Parameters) {
    if (skill.type === "S1") {
        const programs = createS1(skill, talent);

        return { action: { definitions: [programs.action] }, skill: programs.skill };
    }

    const programs = createS2(skill, talent);

    return {
        action: {
            definitions: [programs.normal, programs.enhanced],
            select: (battle: BattleState, self: BluePoison) => ({
                state: battle,
                value: [self.skill.activation === null ? programs.normal.id : programs.enhanced.id],
            }),
        },
        skill: programs.skill,
    };
}

export function create(parameters: Parameters): BluePoison["definition"] {
    const programs = createPrograms(parameters);

    return {
        ...baseUnit(operatorId, { base: "SNIPER", sub: "MARKSMAN" }, parameters, "RANGED"),
        action: {
            engagementAttack: null,
            ...actionAttributes(
                parameters.attributes.attackSpeed,
                parameters.attributes.baseAttackTime,
            ),
            ...programs.action,
        },
        skill: { definition: programs.skill },
        hooks: groundSpeed(parameters.groundSpeed),
    };
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
