import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2/index.js";

export type Ripresa = Operator & ActionCapability<Ripresa> & SkillCapability<Ripresa>;

function combat(parameters: Parameters): Pick<Ripresa["definition"], "action" | "skill"> {
    const { attributes, skill } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);

    switch (skill.type) {
        case "S1": {
            const replacement = createS1(parameters, skill);

            return {
                action: { engagementAttack: null, ...period, definitions: [replacement.action] },
                skill: { definition: replacement.skill },
            };
        }

        case "S2": {
            const normal = createNormal(parameters);
            const cast = createS2(parameters, skill);

            return {
                action: {
                    engagementAttack: null,
                    ...period,
                    definitions: [normal, cast.action],
                    select: (state, self) => ({
                        state,
                        value: self.skill.activation === null ? [normal.id] : [],
                    }),
                },
                skill: { definition: cast.skill },
            };
        }
    }
}

export function create(parameters: Parameters): Ripresa["definition"] {
    return {
        ...baseUnit(operatorId, { base: "CASTER", sub: "SPLASH_CASTER" }, parameters, "RANGED"),
        ...combat(parameters),
        hooks: Hooks.empty(),
    };
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}
