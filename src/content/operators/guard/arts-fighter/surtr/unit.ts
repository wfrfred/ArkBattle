import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { blockedFragile, freeAttackSpeed } from "../module.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { moltenFire, remnant } from "./talent.js";

export type Surtr = Operator & ActionCapability<Surtr> & SkillCapability<Surtr>;

function combat({ attributes, skill }: Parameters): Pick<Surtr["definition"], "action" | "skill"> {
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S1") {
        const program = createS1(skill);

        return {
            action: { ...period, engagementAttack: null, definitions: [program.action] },
            skill: { definition: program.skill },
        };
    }

    const normal = createNormal();
    const program = skill.type === "S2" ? createS2(skill, normal.id) : createS3(skill, normal.id);

    return {
        action: {
            ...period,
            engagementAttack: null,
            definitions:
                "opening" in program
                    ? [normal, program.opening, program.attack]
                    : [normal, program.attack],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? program.attack.id : normal.id,
                ],
            }),
        },
        skill: { definition: program.skill },
    };
}

export function create(parameters: Parameters): Surtr["definition"] {
    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "ARTS_FIGHTER" }, parameters),
        ...combat(parameters),
        hooks: moltenFire(parameters.penetration)
            .merge(remnant(parameters.remnant))
            .merge(freeAttackSpeed(parameters.freeSpeed))
            .merge(blockedFragile("ARTS", parameters.fragile)),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
