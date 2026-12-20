import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { mode } from "../../../../common/mode.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as isolation from "../isolation.js";
import * as trait from "../trait.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1, isCharged } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import * as talent from "./talent.js";

export type Penance = Operator & ActionCapability<Penance> & SkillCapability<Penance>;

export type Definition = Penance["definition"];

export function create(parameters: Parameters): Definition {
    const { attributes, skill } = parameters;
    const action = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    const base = {
        ...baseUnit(operatorId, { base: "DEFENDER", sub: "JUGGERNAUT" }, parameters),
        hooks: trait
            .hooks(parameters.blockedDamageScale)
            .merge(isolation.hooks(parameters.isolation))
            .merge(
                talent.hooks(
                    parameters.barrier,
                    parameters.reflectScale,
                    skill.type === "S2" ? skill.barrierScale : 1,
                ),
            ),
    };
    if (skill.type === "S1") {
        const program = createS1(skill);

        return {
            ...base,
            ...mode<Penance>((_battle, self) => {
                const { activation, sp } = self.skill;
                const charged =
                    activation === null
                        ? sp?.value === skill.sp.capacity
                        : activation.lifecycle === "ACTIVE" && isCharged(activation);

                return charged ? "S1_Charge" : null;
            }),
            action: { ...action, definitions: [program.action] },
            skill: { definition: program.skill },
        };
    }

    const normal = createNormal();
    if (skill.type === "S2") {
        return {
            ...base,
            action: {
                ...action,
                definitions: [normal],
                select: (battle, self) => ({
                    state: battle,
                    value: self.skill.activation === null ? [normal.id] : [],
                }),
            },
            skill: { definition: createS2(skill, normal.id) },
        };
    }

    const program = createS3(skill, parameters.barrier.limit, normal.id);

    return {
        ...base,
        action: {
            ...action,
            definitions: [normal, program.opening, program.action],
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
