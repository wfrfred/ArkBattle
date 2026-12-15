import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as operatorCard } from "../../../common/card.js";
import * as uses from "../../../common/skill-uses.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { rangedAttack } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";

export type Amiya = Operator & ActionCapability<Amiya> & SkillCapability<Amiya>;

export function create(parameters: Parameters): Amiya["definition"] {
    const { attributes, skill } = parameters;
    const normal = rangedAttack("normal-attack", "projectile_chr_amiya3", 48, 23);
    const { definition, attack, opening } =
        skill.type === "S1" ? createS1(parameters, skill) : createS2(parameters, skill);

    return {
        ...baseUnit(operatorId, { base: "MEDIC", sub: "INCANTATION_MEDIC" }, parameters),
        hooks: Hooks.empty(),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal, opening, attack],
            select(state, self) {
                if (self.action.actions.get(opening.id)!.execution !== null) {
                    return { state, value: [] };
                }

                return { state, value: [self.skill.activation === null ? normal.id : attack.id] };
            },
        },
        skill: { definition },
    };
}

export function createCard(parameters: Parameters) {
    const { cost, redeployTime } = parameters.attributes;
    const base = operatorCard({ cost, redeployTime, placement: parameters.position });

    return parameters.skill.type === "S2" ? uses.limited(base) : base;
}
