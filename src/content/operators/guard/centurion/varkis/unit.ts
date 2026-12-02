import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { createAttack } from "./action.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";
import * as talent from "./talent.js";
import * as shield from "./shield.js";

export type Varkis = Operator & ActionCapability<Varkis> & SkillCapability<Varkis>;

export function create(parameters: Parameters): Varkis["definition"] {
    const { attributes } = parameters;
    const attack = createAttack(parameters);

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "CENTURION" }, parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [attack],
        },
        skill: { definition: createSkill(parameters.skill, attack) },
        hooks: talent.createHooks(parameters).merge(shield.createHooks(parameters.skill)),
    };
}
