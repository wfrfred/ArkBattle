import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as trait from "../trait.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import * as talent from "./talent.js";

export { createCard } from "./card.js";

export type FangTheFireSharpened = Operator &
    ActionCapability<FangTheFireSharpened> &
    SkillCapability<FangTheFireSharpened>;

function combat(
    parameters: Parameters,
): Pick<FangTheFireSharpened["definition"], "action" | "skill" | "hooks"> {
    const { attributes, skill } = parameters;
    const actionBase = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    const hooks = trait.hooks(parameters.killDp).merge(talent.hooks(parameters.talent));

    if (skill.type === "S1") {
        const selected = createS1(skill);

        return {
            action: { ...actionBase, definitions: [selected.action] },
            skill: { definition: selected.skill },
            hooks: hooks.merge(selected.hooks),
        };
    }

    const normal = createNormal();
    const special = createS2(skill, normal);

    return {
        action: {
            ...actionBase,
            definitions: [normal, special.attack],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? special.attack.id : normal.id,
                ],
            }),
        },
        skill: { definition: special.skill },
        hooks,
    };
}

export function create(parameters: Parameters): FangTheFireSharpened["definition"] {
    return {
        ...baseUnit(operatorId, { base: "VANGUARD", sub: "CHARGER" }, parameters),
        deployable: trait.deployable(parameters.position, parameters.refundLimit),
        ...combat(parameters),
    };
}
