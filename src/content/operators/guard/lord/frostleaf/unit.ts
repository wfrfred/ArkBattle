import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createAttack } from "./action.js";
import { artsDamage } from "../module.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Frostleaf = Operator &
    actions.ActionCapability<Frostleaf> &
    skills.SkillCapability<Frostleaf>;

export function create(parameters: Parameters): Frostleaf["definition"] {
    const { attributes, baseAttackTimeDelta, artsScale } = parameters;
    const { action: attack, skill } = createAttack(parameters);

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "LORD" }, parameters),
        action: {
            ...actionAttributes(
                attributes.attackSpeed,
                attributes.baseAttackTime + baseAttackTimeDelta,
            ),
            definitions: [attack],
        },
        skill: { definition: skill },
        hooks: artsDamage(artsScale),
    } satisfies Frostleaf["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
