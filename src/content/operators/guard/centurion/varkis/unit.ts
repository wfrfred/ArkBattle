import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2/index.js";
import { operatorId, type Parameters } from "./parameters.js";
import * as talent from "./talent.js";

export type Varkis = Operator & ActionCapability<Varkis> & SkillCapability<Varkis>;

function combat(parameters: Parameters) {
    const { skill } = parameters;
    const hooks = talent.createHooks(parameters);
    if (skill.type === "S1") {
        return { ...createS1(skill), hooks };
    }

    const selected = createS2(skill);

    return { ...selected, hooks: hooks.merge(selected.hooks) };
}

export function create(parameters: Parameters): Varkis["definition"] {
    const { attributes } = parameters;
    const selected = combat(parameters);

    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "CENTURION" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: selected.definitions,
            select: (battle) => ({ state: battle, value: [selected.action.id] }),
        },
        skill: { definition: selected.skill },
        hooks: selected.hooks,
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
