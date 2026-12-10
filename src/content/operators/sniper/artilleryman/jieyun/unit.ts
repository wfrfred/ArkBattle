import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { fixedDefensePenetration } from "../module.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { talentHooks } from "./talent.js";

export type Jieyun = Operator & ActionCapability<Jieyun> & SkillCapability<Jieyun>;

export function create(parameters: Parameters): Jieyun["definition"] {
    const { attributes, skill } = parameters;
    const normal = createNormal();
    const selected =
        skill.type === "S1"
            ? createS1(skill, normal.id)
            : createS2(skill, normal.id, parameters.range);
    const activeActions = skill.type === "S1" ? [selected.action.id] : [];

    return {
        ...baseUnit(operatorId, { base: "SNIPER", sub: "ARTILLERYMAN" }, parameters),
        hooks: talentHooks(parameters.talent).merge(
            fixedDefensePenetration(parameters.penetration),
        ),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal, selected.action],
            select: (battle, self) => {
                if (self.skill.activation === null) {
                    return { state: battle, value: [normal.id] };
                }

                return { state: battle, value: activeActions };
            },
        },
        skill: { definition: selected.skill },
    };
}

export { createCard } from "./card.js";
