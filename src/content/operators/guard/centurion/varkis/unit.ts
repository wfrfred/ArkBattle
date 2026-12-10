import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2/index.js";
import { operatorId, type Parameters } from "./parameters.js";
import * as talent from "./talent.js";

export type Varkis = Operator & ActionCapability<Varkis> & SkillCapability<Varkis>;

function combat(parameters: Parameters): Pick<Varkis["definition"], "action" | "skill" | "hooks"> {
    const { attributes, skill } = parameters;
    const hooks = talent.createHooks(parameters);
    const actionBase = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    if (skill.type === "S1") {
        const selected = createS1(skill);

        return {
            action: { ...actionBase, definitions: [selected.action] },
            skill: { definition: selected.skill },
            hooks,
        };
    }

    const normal = createNormal();
    const selected = createS2(skill, normal);

    return {
        action: {
            ...actionBase,
            definitions: [normal, selected.attack, selected.opening],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? selected.attack.id : normal.id,
                ],
            }),
        },
        skill: { definition: selected.skill },
        hooks: hooks.merge(selected.hooks),
    };
}

export function create(parameters: Parameters): Varkis["definition"] {
    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "CENTURION" }, parameters),
        ...combat(parameters),
    } satisfies Varkis["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
