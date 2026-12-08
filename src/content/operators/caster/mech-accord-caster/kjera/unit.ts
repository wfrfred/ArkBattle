import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { talentHooks } from "./talent.js";

export type Kjera = Operator & ActionCapability<Kjera> & SkillCapability<Kjera>;

export function create(parameters: Parameters): Kjera["definition"] {
    const { skill, attributes } = parameters;
    const program = skill.type === "S1" ? createS1(parameters, skill) : createS2(parameters, skill);

    return {
        ...baseUnit(
            operatorId,
            { base: "CASTER", sub: "MECH_ACCORD_CASTER" },
            parameters,
            "RANGED",
        ),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: program.definitions,
            select: (battle) => ({ state: battle, value: [program.action.id] }),
        },
        skill: { definition: program.skill },
        hooks: talentHooks(parameters.talent),
    };
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
