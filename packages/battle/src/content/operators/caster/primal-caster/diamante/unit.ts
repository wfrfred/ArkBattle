import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { burstDamage } from "../module.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { talentHooks } from "./talent.js";

export type Kaitou = Operator & ActionCapability<Kaitou> & SkillCapability<Kaitou>;

export function create(parameters: Parameters): Kaitou["definition"] {
    const { attributes, skill } = parameters;
    const normal = createNormal();
    const selected = skill.type === "S1" ? createS1(skill, normal) : createS2(skill, normal);

    return {
        ...baseUnit(operatorId, { base: "CASTER", sub: "PRIMAL_CASTER" }, parameters),
        hooks: talentHooks(parameters.talent).merge(burstDamage(parameters.burstDamageScale)),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal, selected.attack],
            select: (battle, self) => ({
                state: battle,
                value: [self.skill.activation === null ? normal.id : selected.attack.id],
            }),
        },
        skill: { definition: selected.skill },
    } satisfies Kaitou["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
