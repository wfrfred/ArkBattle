import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as trait from "../trait.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createNormal } from "./attack.js";
import * as talent from "./talent.js";

export type Branch = Operator & ActionCapability<Branch> & SkillCapability<Branch>;

export function create(parameters: Parameters): Branch["definition"] {
    const { attributes } = parameters;
    const normal = createNormal();
    const actionBase = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    const base = {
        ...baseUnit(
            operatorId,
            { profession: "DEFENDER", subProfession: "JUGGERNAUT" },
            parameters,
        ),
        hooks: trait
            .hooks(parameters.blockedDamageScale)
            .merge(talent.hooks(parameters.recoveryRatio, parameters.moduleDefense)),
    };
    if (parameters.skill.type === "S1") {
        return {
            ...base,
            action: { engagementAttack: null, ...actionBase, definitions: [normal] },
            skill: { definition: createS1(parameters.skill) },
        } satisfies Branch["definition"];
    }

    const special = createS2(parameters.skill, normal);
    const { opening, group } = special;

    return {
        ...base,
        action: {
            engagementAttack: null,
            ...actionBase,
            definitions: [normal, opening, group],
            select: special.select,
        },
        skill: { definition: special.skill },
    } satisfies Branch["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
