import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { blockedElementalDamage } from "../trait.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { operatorId, type Parameters } from "./parameters.js";
import { talentHooks } from "./talent.js";

export type Caleido = Operator & ActionCapability<Caleido> & SkillCapability<Caleido>;

export function create(parameters: Parameters): Caleido["definition"] {
    const { attributes, talent, blockedElementalScale } = parameters;
    const selected =
        parameters.skill.type === "S1" ? createS1(parameters.skill) : createS2(parameters.skill);
    const { action, skill } = selected;

    return {
        ...baseUnit(operatorId, { base: "DEFENDER", sub: "PRIMAL_PROTECTOR" }, parameters),
        hooks: talentHooks(talent).merge(blockedElementalDamage(blockedElementalScale)),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: selected.definitions,
            select: (battle) => ({ state: battle, value: [action.id] }),
        },
        skill: { definition: skill },
    } satisfies Caleido["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
