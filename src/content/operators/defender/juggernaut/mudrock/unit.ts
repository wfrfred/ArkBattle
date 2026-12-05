import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as trait from "../trait.js";
import { createNormal, createS2 as createS2Action, createS3 as createS3Action } from "./action.js";
import * as skill from "./skill.js";
import * as talent from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Mudrock = Operator & ActionCapability<Mudrock> & SkillCapability<Mudrock>;

export type Definition = Mudrock["definition"];

export function create(parameters: Parameters): Definition {
    const { attributes } = parameters;
    const normal = createNormal();
    const actionBase = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    const base = {
        ...baseUnit(
            operatorId,
            { profession: "DEFENDER", subProfession: "JUGGERNAUT" },
            {
                ...parameters,
                range: parameters.normalAttack.range,
            },
        ),
        hooks: talent.hooks(parameters.shield).merge(trait.hooks(parameters.blockedDamageScale)),
    };
    if (parameters.skill.type === "S1") {
        return {
            ...base,
            action: { ...actionBase, definitions: [normal] },
            skill: { definition: skill.createS1(parameters.skill) },
        } satisfies Definition;
    }

    if (parameters.skill.type === "S3") {
        const special = createS3Action();
        const program = skill.createS3(parameters.skill, normal, special);

        return {
            ...base,
            action: {
                ...actionBase,
                definitions: [normal, special],
                select: program.select,
            },
            skill: { definition: program.definition },
        } satisfies Definition;
    }

    const special = createS2Action(parameters.skill);

    return {
        ...base,
        action: {
            ...actionBase,
            definitions: [normal, special],
            select: (battle, self) => ({
                state: battle,
                value: [self.skill.activation === null ? normal.id : special.id],
            }),
        },
        skill: { definition: skill.createS2(parameters.skill, normal, special) },
    } satisfies Definition;
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
