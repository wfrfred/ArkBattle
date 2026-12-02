import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { createAttack } from "./action.js";
import { createSkill } from "./skill.js";
import { artsDamage } from "./module.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Frostleaf = Operator &
    actions.ActionCapability<Frostleaf> &
    skills.SkillCapability<Frostleaf>;

export function create(parameters: Parameters): Frostleaf["definition"] {
    const { attributes, baseAttackTimeDelta, skill, artsScale } = parameters;
    const attack = createAttack(parameters);

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "LORD" }, parameters),
        action: {
            ...actionAttributes(
                attributes.attackSpeed,
                attributes.baseAttackTime + baseAttackTimeDelta,
            ),
            definitions: [attack],
        },
        skill: { definition: createSkill(skill, attack) },
        hooks: artsDamage(artsScale),
    } satisfies Frostleaf["definition"];
}
