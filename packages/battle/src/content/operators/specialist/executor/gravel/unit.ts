import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { hooks } from "./talent.js";

export type Gravel = Operator & ActionCapability<Gravel> & SkillCapability<Gravel>;

export function create(parameters: Parameters): Gravel["definition"] {
    const base = baseUnit(operatorId, { base: "SPECIALIST", sub: "EXECUTOR" }, parameters);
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

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
