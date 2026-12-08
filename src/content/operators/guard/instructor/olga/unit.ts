import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { unblockedAttack } from "../trait.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createTalent, type Talent } from "./talent.js";

export type Olga = Operator & ActionCapability<Olga> & SkillCapability<Olga>;

function combat(
    parameters: Parameters,
    talent: Talent,
): Pick<Olga["definition"], "action" | "skill"> {
    const { attributes, skill } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S1") {
        const program = createS1(skill);

        return {
            action: { engagementAttack: null, ...period, definitions: [program.action] },
            skill: { definition: program.skill },
        };
    }

    const normal = createNormal();
    const enhanced = createS2(skill, talent, normal, parameters.range);

    return {
        action: {
            engagementAttack: null,
            ...period,
            definitions: [normal, enhanced.attack],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? enhanced.attack.id : normal.id,
                ],
            }),
        },
        skill: { definition: enhanced.skill },
    };
}

export function create(parameters: Parameters): Olga["definition"] {
    const talent = createTalent(parameters);

    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "INSTRUCTOR" }, parameters),
        ...combat(parameters, talent),
        hooks: unblockedAttack(parameters.unblockedScale).merge(talent.hooks),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
