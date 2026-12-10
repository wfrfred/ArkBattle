import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { alcX } from "../module.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";

export type Homebound = Operator & ActionCapability<Homebound> & SkillCapability<Homebound>;

export function create(parameters: Parameters): Homebound["definition"] {
    const { attributes, skill, talent } = parameters;
    const normal = createNormal();
    const selected =
        skill.type === "S1" ? createS1(skill, talent, normal) : createS2(skill, talent, normal);

    return {
        ...baseUnit(operatorId, { base: "SPECIALIST", sub: "ALCHEMIST" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal, selected.action],
            select: (state, self) => ({
                state,
                value: self.skill.activation === null ? [normal.id] : [],
            }),
        },
        skill: { definition: selected.skill },
        hooks: alcX(parameters.moduleRecovery),
    } satisfies Homebound["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
