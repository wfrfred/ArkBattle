import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability, Skill } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as flight from "./flight.js";
import { operatorId, type Parameters } from "./parameters.js";
import * as talent from "./talent.js";

export type Cloudtrail = Operator &
    ActionCapability<Cloudtrail> &
    SkillCapability<Cloudtrail> & { readonly skill: Skill<flight.Mode> };

export function create(parameters: Parameters): Cloudtrail["definition"] {
    const { attributes, groundDefense, airScale } = parameters;
    const behavior = flight.create(parameters.skill);

    return {
        ...baseUnit(
            operatorId,
            { profession: "SPECIALIST", subProfession: "SKYRANGER" },
            parameters,
        ),
        skill: { definition: behavior.skill },
        hooks: talent.hooks(groundDefense, airScale),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            ...behavior.action,
        },
    } satisfies Cloudtrail["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
