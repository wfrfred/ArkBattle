import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import * as capabilities from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { eliteHitSp, fixedResistancePenetration } from "../module.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2/index.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { talentHooks } from "./talent.js";
import { createS3 } from "./s3.js";

export { createRosterEffects } from "./talent.js";

export type Eyjafjalla = Operator & ActionCapability<Eyjafjalla> & SkillCapability<Eyjafjalla>;

export type Definition = Eyjafjalla["definition"];

function combat(parameters: Parameters): Pick<Definition, "action" | "skill"> {
    const { attributes, skill } = parameters;
    const period = capabilities.actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);

    switch (skill.type) {
        case "S1":
            return {
                action: {
                    engagementAttack: null,
                    ...period,
                    definitions: [createNormal()],
                },
                skill: { definition: createS1(skill) },
            };

        case "S2": {
            const ignition = createS2(skill);

            return {
                action: { engagementAttack: null, ...period, definitions: [ignition.action] },
                skill: { definition: ignition.skill },
            };
        }

        case "S3": {
            const normal = createNormal();
            const eruption = createS3(skill, normal);

            return {
                action: {
                    engagementAttack: null,
                    ...period,
                    definitions: [normal, eruption.action],
                    select: (state, self) => ({
                        state,
                        value: [self.skill.activation === null ? normal.id : eruption.action.id],
                    }),
                },
                skill: { definition: eruption.skill },
            };
        }
    }
}

export function create(parameters: Parameters) {
    return {
        ...baseUnit(operatorId, { base: "CASTER", sub: "CORE_CASTER" }, parameters),
        ...combat(parameters),
        hooks: talentHooks(parameters)
            .merge(eliteHitSp(parameters.eliteHitSp))
            .merge(fixedResistancePenetration(parameters.penetration)),
    } satisfies Definition;
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
