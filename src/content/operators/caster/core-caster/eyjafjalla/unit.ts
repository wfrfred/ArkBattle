import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import * as capabilities from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { eliteHitSp } from "../module.js";
import { create as createChant } from "./chant.js";
import { createIgnition } from "./ignition.js";
import { create as normalAttack } from "./normal.js";
import { operatorId, type Parameters } from "./parameters.js";
import { talentHooks } from "./talent.js";
import * as volcano from "./volcano.js";

export type Eyjafjalla = Operator & ActionCapability<Eyjafjalla> & SkillCapability<Eyjafjalla>;

export type Definition = Eyjafjalla["definition"];

function combat(parameters: Parameters): Pick<Definition, "action" | "skill"> {
    const { attributes, skill } = parameters;
    const period = capabilities.actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);

    switch (skill.type) {
        case "S1":
            return {
                action: { ...period, definitions: [normalAttack(parameters)] },
                skill: { definition: createChant(skill) },
            };

        case "S2": {
            const ignition = createIgnition(parameters, skill);

            return {
                action: { ...period, definitions: [ignition.action] },
                skill: { definition: ignition.skill },
            };
        }

        case "S3": {
            const normal = normalAttack(parameters);
            const eruption = volcano.createAction(parameters, skill);

            return {
                action: {
                    ...period,
                    definitions: [normal, eruption],
                    select: (state, self) => ({
                        state,
                        value: [self.skill.activation === null ? normal.id : eruption.id],
                    }),
                },
                skill: { definition: volcano.createSkill(skill, normal, eruption) },
            };
        }
    }
}

export function create(parameters: Parameters) {
    return {
        ...baseUnit(operatorId, { profession: "CASTER", subProfession: "CORE_CASTER" }, parameters),
        ...combat(parameters),
        hooks: talentHooks(parameters).merge(eliteHitSp(parameters.eliteHitSp)),
    } satisfies Definition;
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
