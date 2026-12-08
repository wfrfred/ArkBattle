import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createAttack } from "../attack.js";
import { closeRangeAttack } from "../trait.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";
import { hooks } from "./talent.js";

export type Kichisei = Operator & ActionCapability<Kichisei> & SkillCapability<Kichisei>;

export function create(parameters: Parameters): Kichisei["definition"] {
    const { attributes } = parameters;
    const normal = createAttack<Kichisei>(
        "normal-attack",
        {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 70,
            minScale: 0.1,
            maxScale: null,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
        },
        [],
    );
    const program = createSkill(parameters.skill, normal);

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
