import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { unblockedAttack } from "../trait.js";
import { createAttack } from "./attack.js";
import { moduleRecovery } from "./module.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1, createS2 } from "./skill.js";
import { createTalent } from "./talent.js";

export type Swire = Operator & ActionCapability<Swire> & SkillCapability<Swire>;

export function create(parameters: Parameters): Swire["definition"] {
    const { attributes, skill } = parameters;
    const normal = createAttack("normal-attack");
    const attack = createAttack(skill.type === "S1" ? "swire/command" : "swire/joint-action");
    const talent = createTalent(parameters);

    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "INSTRUCTOR" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal, attack],
            select: (battle, self) => ({
                state: battle,
                value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal.id],
            }),
        },
        skill: {
            definition:
                skill.type === "S1"
                    ? createS1(skill, talent, normal, attack)
                    : createS2(skill, talent, normal, attack),
        },
        hooks: unblockedAttack(parameters.unblockedScale)
            .merge(talent.hooks)
            .merge(moduleRecovery(parameters.moduleRecovery)),
    } satisfies Swire["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
