import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1, createS2 } from "./skill.js";
import { hooks } from "./talent.js";

export type Gravel = Operator & ActionCapability<Gravel> & SkillCapability<Gravel>;

export function create(parameters: Parameters): Gravel["definition"] {
    const base = baseUnit(
        operatorId,
        { profession: "SPECIALIST", subProfession: "EXECUTOR" },
        parameters,
    );
    const { attributes, refundRate, skill } = parameters;

    return {
        ...base,
        deployable:
            refundRate === null
                ? base.deployable
                : { ...base.deployable, refund: { rate: refundRate, limit: "DEPLOYMENT_COST" } },
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [createNormal()],
        },
        skill: { definition: skill.type === "S1" ? createS1(skill) : createS2(skill) },
        hooks: hooks(parameters),
    } satisfies Gravel["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
