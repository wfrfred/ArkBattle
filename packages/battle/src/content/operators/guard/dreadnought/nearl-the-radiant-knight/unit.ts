import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { hooks } from "./talent.js";

export type Nearl = Operator & ActionCapability<Nearl> & SkillCapability<Nearl>;

export function create(parameters: Parameters): Nearl["definition"] {
    const { attributes, skill } = parameters;
    const normal = createNormal();
    const base = {
        ...baseUnit(operatorId, { base: "GUARD", sub: "DREADNOUGHT" }, parameters),
        hooks: hooks(parameters),
    };
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S2") {
        return {
            ...base,
            action: { engagementAttack: null, ...period, definitions: [normal] },
            skill: { definition: createS2(skill) },
        };
    }

    const selected = skill.type === "S1" ? createS1(skill, normal.id) : createS3(skill, normal.id);

    return {
        ...base,
        action: {
            engagementAttack: null,
            ...period,
            definitions: [normal, selected.action],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? selected.action.id : normal.id,
                ],
            }),
        },
        skill: { definition: selected.skill },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position, skill }: Parameters) {
    const card = createOperatorCard({ cost, redeployTime, placement: position });

    return skill.type === "S2" ? { ...card, slot: 0 } : card;
}
