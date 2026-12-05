import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { blockedElementalDamage } from "../trait.js";
import { createAttack } from "./action.js";
import { operatorId, type Parameters } from "./parameters.js";
import { talentHooks } from "./talent.js";

export type Caleido = Operator & ActionCapability<Caleido> & SkillCapability<Caleido>;

export function create(parameters: Parameters): Caleido["definition"] {
    const { attributes, talent, blockedElementalScale } = parameters;
    const { action, skill } = createAttack(parameters);

    return {
        ...baseUnit(
            operatorId,
            { profession: "DEFENDER", subProfession: "PRIMAL_PROTECTOR" },
            parameters,
        ),
        hooks: talentHooks(talent).merge(blockedElementalDamage(blockedElementalScale)),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [action],
        },
        skill: { definition: skill },
    } satisfies Caleido["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
