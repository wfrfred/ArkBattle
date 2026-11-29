import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { create as createAction } from "./action.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";
import { hooks } from "./talent.js";

export type Gravel = Operator & ActionCapability<Gravel> & SkillCapability<Gravel>;

export function create(parameters: Parameters): Gravel["definition"] {
    const base = baseUnit(
        operatorId,
        { profession: "SPECIALIST", subProfession: "EXECUTOR" },
        parameters,
    );
    const { attributes, refundRate } = parameters;

    return {
        ...base,
        deployable:
            refundRate === null
                ? base.deployable
                : { ...base.deployable, refund: { rate: refundRate, limit: "DEPLOYMENT_COST" } },
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [createAction(parameters)],
        },
        skill: { definition: createSkill(parameters.skill) },
        hooks: hooks(parameters),
    } satisfies Gravel["definition"];
}
