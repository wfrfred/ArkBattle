import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createWithTalent } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { alcX } from "../module.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { roadHooks, snapshot } from "./roads.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { passive } from "./talent.js";

export type Thorns = Operator & ActionCapability<Thorns> & SkillCapability<Thorns>;

function combat(parameters: Parameters): Pick<Thorns["definition"], "action" | "skill"> {
    const { attributes, skill } = parameters;
    const common = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    if (skill.type === "S1") {
        const selected = createS1(skill, parameters);

        return {
            action: { ...common, definitions: [selected.action] },
            skill: { definition: selected.skill },
        };
    }

    const normal = createNormal(skill.type === "S3" ? 21 : 15);
    const selected =
        skill.type === "S2"
            ? createS2(skill, parameters, normal)
            : createS3(skill, parameters, normal);

    return {
        action: {
            ...common,
            definitions: [normal, selected.action],
            select: (state, self) => ({
                state,
                value: self.skill.activation === null ? [normal.id] : [],
            }),
        },
        skill: { definition: selected.skill },
    };
}

export function create(parameters: Parameters): Thorns["definition"] {
    return {
        ...baseUnit(operatorId, { base: "SPECIALIST", sub: "ALCHEMIST" }, parameters),
        ...combat(parameters),
        hooks: roadHooks(alcX(parameters.moduleRecovery), parameters),
    };
}

export function createCard(parameters: Parameters) {
    const card = createWithTalent(parameters, passive(parameters.attackBonus));
    const { roads } = parameters;
    if (roads === null) {
        return card;
    }

    return {
        ...card,
        initialize: (state: BattleState) => ({
            state,
            value: snapshot(state.battlefield.map, roads.length),
        }),
    };
}
