import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createAttack } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";
import { talentHooks } from "./talent.js";

export type Pramanix = Operator & ActionCapability<Pramanix> & SkillCapability<Pramanix>;

export function create(parameters: Parameters): Pramanix["definition"] {
    const { attributes, skill } = parameters;
    const normal = createAttack(parameters, "normal-attack", parameters.targets, false);
    const special = createAttack(
        parameters,
        "pramanix/skill-attack",
        skill.type === "S1" ? skill.targets : parameters.targets,
        true,
    );

    return {
        ...baseUnit(operatorId, { base: "SUPPORTER", sub: "HEXER" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal, special],
            select: (battle, self) => ({
                state: battle,
                value: [self.skill.activation?.lifecycle === "ACTIVE" ? special.id : normal.id],
            }),
        },
        skill: { definition: createSkill(skill, normal.id, special.id) },
        hooks: talentHooks(parameters.talent),
    } satisfies Pramanix["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
