import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { artsDamage } from "../module.js";
import { createAttack } from "./action.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";

export type Lappland = Operator & ActionCapability<Lappland> & SkillCapability<Lappland>;

export function create(parameters: Parameters): Lappland["definition"] {
    const { attributes, artsScale } = parameters;
    const attack = createAttack(parameters);

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "LORD" }, parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [attack],
        },
        skill: { definition: createSkill(parameters.skill, attack) },
        hooks: artsDamage(artsScale),
    } satisfies Lappland["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
