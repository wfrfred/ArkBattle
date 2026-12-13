import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { airAttack, groundSpeed } from "../module.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { ironString, tactics } from "./talent.js";

export type Archetto = Operator & ActionCapability<Archetto> & SkillCapability<Archetto>;

function programs(skill: Parameters["skill"]) {
    if (skill.type === "S1") {
        const result = createS1(skill);

        return { action: { definitions: [result.action] }, skill: result.skill };
    }

    const normal = createNormal();
    if (skill.type === "S2") {
        const result = createS2(skill);

        return {
            action: {
                definitions: [normal, result.cast],
                select: (battle: BattleState, self: Archetto) => ({
                    state: battle,
                    value: self.skill.activation === null ? [normal.id] : [],
                }),
            },
            skill: result.skill,
        };
    }

    const result = createS3(skill);

    return {
        action: {
            definitions: [normal, result.attack],
            select: (battle: BattleState, self: Archetto) => ({
                state: battle,
                value: [self.skill.activation === null ? normal.id : result.attack.id],
            }),
        },
        skill: result.skill,
    };
}

export function create(parameters: Parameters): Archetto["definition"] {
    const { action, skill } = programs(parameters.skill);

    return {
        ...baseUnit(operatorId, { base: "SNIPER", sub: "MARKSMAN" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(
                parameters.attributes.attackSpeed,
                parameters.attributes.baseAttackTime,
            ),
            ...action,
        },
        skill: { definition: skill },
        hooks: tactics(parameters.tactics)
            .merge(ironString(parameters.shield))
            .merge(airAttack(parameters.airScale))
            .merge(groundSpeed(parameters.groundSpeed)),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
