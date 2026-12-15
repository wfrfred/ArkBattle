import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { blockedElementalDamage } from "../trait.js";
import { createNormal } from "./attack.js";
import { hospitality } from "./hospitality.js";
import { operatorId, type Parameters } from "./parameters.js";
import { benefits, personalBenefits } from "./recovery.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";

export type Yu = Operator & ActionCapability<Yu> & SkillCapability<Yu>;

function selectSkill(
    { skill, recovery, shared }: Parameters,
    normal: string,
    auras: ReturnType<typeof benefits>,
) {
    switch (skill.type) {
        case "S1":
            return createS1(skill, normal);

        case "S2":
            return createS2(skill, normal);

        case "S3":
            return createS3(skill, normal, auras, benefits(recovery, shared, true));
    }
}

export function create(parameters: Parameters): Yu["definition"] {
    const { attributes, recovery, personal } = parameters;
    const normal = createNormal();
    const auras = benefits(recovery, personal, false);
    const selected = selectSkill(parameters, normal.id, auras);
    const { attack, opening } = selected;

    return {
        ...baseUnit(operatorId, { base: "DEFENDER", sub: "PRIMAL_PROTECTOR" }, parameters),
        hooks: blockedElementalDamage(parameters.blockedElementalScale)
            .merge(hospitality(parameters.hospitality))
            .merge(personalBenefits(auras)),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: opening === null ? [normal, attack] : [normal, attack, opening],
            select(battle, self) {
                if (opening !== null && self.action.actions.get(opening.id)?.execution) {
                    return { state: battle, value: [] };
                }

                return {
                    state: battle,
                    value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal.id],
                };
            },
        },
        skill: { definition: selected.skill },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
