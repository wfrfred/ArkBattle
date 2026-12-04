import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as trait from "../trait.js";
import { createNormal, createSkill as createSkillAction } from "./action.js";
import { create as createSkill } from "./skill.js";
import * as talent from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Mudrock = Operator & ActionCapability<Mudrock> & SkillCapability<Mudrock>;

export type Definition = Mudrock["definition"];

export function create(parameters: Parameters): Definition {
    const { attributes } = parameters;
    const normal = createNormal();
    const special = createSkillAction(parameters.s2Action);

    return {
        ...baseUnit(
            operatorId,
            { profession: "DEFENDER", subProfession: "JUGGERNAUT" },
            {
                ...parameters,
                range: parameters.normalAttack.range,
            },
        ),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal, special],
            select: (battle, self) => ({
                state: battle,
                value: [self.skill.activation === null ? normal.id : special.id],
            }),
        },
        skill: { definition: createSkill(parameters.s2Skill, normal, special) },
        hooks: talent.hooks(parameters.shield).merge(trait.hooks(parameters.blockedDamageScale)),
    } satisfies Definition;
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
