import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import * as startup from "../../../../common/actions/startup.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { mode } from "../../../../common/mode.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3, endingId } from "./s3.js";
import { talentHooks } from "./talent.js";

export type Logos = Operator & ActionCapability<Logos> & SkillCapability<Logos>;

export type Definition = Logos["definition"];

function combat({ skill, evolution }: Parameters) {
    switch (skill.type) {
        case "S1":
            return { ...createS1(skill, evolution), extra: [startup.create("logos/startup", 10)] };

        case "S2":
            return { ...createS2(skill, evolution), extra: [] };

        case "S3": {
            const { action, skill: definition, ending } = createS3(skill, evolution);

            return {
                action,
                skill: definition,
                extra: [startup.create("logos/startup", 5), ending],
            };
        }
    }
}

export function create(parameters: Parameters): Definition {
    const normal = createNormal(parameters.evolution);
    const { attributes } = parameters;
    const { action, skill, extra } = combat(parameters);

    return {
        ...baseUnit(operatorId, { base: "CASTER", sub: "CORE_CASTER" }, parameters),
        ...mode<Logos>((_battle, self) =>
            self.action.actions.get(endingId)?.execution != null ? "S3_End" : null,
        ),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal, action, ...extra],
            select(state, self) {
                if (self.action.actions.get(endingId)?.execution != null) {
                    return { state, value: [] };
                }

                return { state, value: [self.skill.activation === null ? normal.id : action.id] };
            },
        },
        skill: { definition: skill },
        hooks: talentHooks(parameters),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
