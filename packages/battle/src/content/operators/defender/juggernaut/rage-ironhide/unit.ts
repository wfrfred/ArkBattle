import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as trait from "../trait.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import * as talent from "./talent.js";

export type RageIronhide = Operator &
    ActionCapability<RageIronhide> &
    SkillCapability<RageIronhide>;

export type Definition = RageIronhide["definition"];

export function create(parameters: Parameters): Definition {
    const { attributes } = parameters;
    const normal = createNormal();
    const program = createS1(parameters.skill, normal.id);

    return {
        ...baseUnit(operatorId, { base: "DEFENDER", sub: "JUGGERNAUT" }, parameters),
        hooks: trait
            .hooks(parameters.blockedDamageScale)
            .merge(talent.chief(parameters.chief))
            .merge(talent.blast(parameters.blast)),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal, program.action],
            select: (battle, self) => ({
                state: battle,
                value: [self.skill.activation === null ? normal.id : program.action.id],
            }),
        },
        skill: { definition: program.skill },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
