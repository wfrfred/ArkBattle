import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { closeRangeAttack } from "../trait.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { hooks } from "./talent.js";

export type Kichisei = Operator & ActionCapability<Kichisei> & SkillCapability<Kichisei>;

export function create(parameters: Parameters): Kichisei["definition"] {
    const { attributes } = parameters;
    const normal = createNormal();
    const program =
        parameters.skill.type === "S1"
            ? createS1(parameters.skill, normal)
            : createS2(parameters.skill, normal);

    return {
        ...baseUnit(operatorId, { base: "SNIPER", sub: "SPREADSHOOTER" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal, program.attack, program.opening],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? program.attack.id : normal.id,
                ],
            }),
        },
        skill: { definition: program.skill },
        hooks: closeRangeAttack(parameters.trait).merge(hooks(parameters.talent)),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
