import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createHealUp } from "../../../common/skills.js";
import { withStandaloneSupply, type Loadout } from "../../../common/loadout.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { phantomCard, supply } from "./summons/card.js";
import { protection } from "./talent.js";

export type Nightingale = Operator & ActionCapability<Nightingale> & SkillCapability<Nightingale>;

function combat({
    attributes,
    skill,
    limit,
}: Parameters): Pick<Nightingale["definition"], "action" | "skill"> {
    const period = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };

    switch (skill.type) {
        case "S1":
            return {
                action: { ...period, definitions: [createNormal(limit)] },
                skill: { definition: createHealUp(skill) },
            };

        case "S2": {
            const enhanced = createS2(skill, limit);

            return {
                action: { ...period, definitions: [enhanced.action] },
                skill: { definition: enhanced.skill },
            };
        }

        case "S3": {
            const enhanced = createS3(skill);

            return {
                action: {
                    ...period,
                    definitions: [createNormal(limit), enhanced.attack],
                    select: enhanced.select,
                },
                skill: { definition: enhanced.skill },
            };
        }
    }
}

export function createLoadout(parameters: Parameters): Loadout<Nightingale["definition"]> {
    const hooks = protection(parameters.protection);

    return {
        associatedCards: parameters.cage ? [phantomCard(parameters.cage)] : [],
        unitDefinition: {
            ...baseUnit(operatorId, { base: "MEDIC", sub: "MULTI_TARGET_MEDIC" }, parameters),
            ...combat(parameters),
            hooks: parameters.cage === null ? hooks : hooks.merge(supply(parameters.cage)),
        },
    };
}

export function create(parameters: Parameters): Nightingale["definition"] {
    return withStandaloneSupply(createLoadout(parameters));
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
