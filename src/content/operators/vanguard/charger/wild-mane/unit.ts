import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { Shifter } from "../../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as trait from "../trait.js";
import * as attack from "./action.js";
import { operatorId, type Parameters } from "./parameters.js";
import * as skill from "./skill.js";
import * as talent from "./talent.js";

export type WildMane = Operator & Shifter & ActionCapability<WildMane> & SkillCapability<WildMane>;

export function create(parameters: Parameters): WildMane["definition"] {
    const { attributes, refundLimit, killDp } = parameters;

    return {
        ...baseUnit(operatorId, { profession: "VANGUARD", subProfession: "CHARGER" }, parameters),
        deployable: trait.deployable(refundLimit),
        shifter: { baseForceLevel: { default: 0, min: null, max: null } },
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            ...attack.create(parameters.skill),
        },
        skill: { definition: skill.create(parameters.skill) },
        hooks: trait.hooks(killDp).merge(talent.hooks(parameters.talent)),
    } satisfies WildMane["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
