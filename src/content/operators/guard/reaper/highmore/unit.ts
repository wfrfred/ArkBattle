import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createAttack } from "../attack.js";
import { traitHooks } from "../recovery.js";
import { normalTiming } from "./attack.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createHooks } from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Highmore = Operator & ActionCapability<Highmore> & SkillCapability<Highmore>;

function combat(parameters: Parameters): Pick<Highmore["definition"], "action" | "skill"> {
    const { skill, attributes } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S1") {
        const selected = createS1(skill);

        return {
            action: { ...period, engagementAttack: null, definitions: [selected.action] },
            skill: { definition: selected.skill },
        };
    }

    const normal = createAttack<Highmore>("normal-attack", normalTiming);
    const selected = createS2(skill, normal);

    return {
        action: {
            ...period,
            engagementAttack: null,
            definitions: [normal, selected.attack, selected.opening],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? selected.attack.id : normal.id,
                ],
            }),
        },
        skill: { definition: selected.skill },
    };
}
export function create(parameters: Parameters): Highmore["definition"] {
    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "REAPER" }, parameters),
        ...combat(parameters),
        hooks: traitHooks(parameters.healing, () => true).merge(
            createHooks(parameters.elementalHealing),
        ),
    } satisfies Highmore["definition"];
}
export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
