import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal, splash, timing } from "../attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { createHooks } from "./talent.js";

export type Pepe = Operator & ActionCapability<Pepe> & SkillCapability<Pepe>;

const normalTiming = timing(25, 54);

function combat({
    skill,
    trait,
    attributes,
}: Parameters): Pick<Pepe["definition"], "action" | "skill"> {
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S1") {
        const selected = createS1(skill, trait, normalTiming);

        return {
            action: { ...period, engagementAttack: null, definitions: [selected.action] },
            skill: { definition: selected.skill },
        };
    }

    const normal = createNormal<Pepe>(normalTiming, splash(trait, 1));
    const selected = skill.type === "S2" ? createS2(skill, trait) : createS3(skill, trait);

    return {
        action: {
            ...period,
            engagementAttack: null,
            definitions: [normal, selected.opening, selected.attack],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? selected.attack.id : normal.id,
                ],
            }),
        },
        skill: { definition: selected.skill },
    };
}

export function create(parameters: Parameters): Pepe["definition"] {
    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "EARTHSHAKER" }, parameters),
        ...combat(parameters),
        hooks: createHooks(parameters),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
