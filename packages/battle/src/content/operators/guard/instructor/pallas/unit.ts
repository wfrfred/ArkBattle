import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { unblockedAttack } from "../trait.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { birthOfAHero, goddess } from "./talent.js";

export type Pallas = Operator & ActionCapability<Pallas> & SkillCapability<Pallas>;

function combat({
    attributes,
    skill,
    front,
}: Parameters): Pick<Pallas["definition"], "action" | "skill"> {
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S1") {
        const program = createS1(skill);

        return {
            action: { engagementAttack: null, ...period, definitions: [program.action] },
            skill: { definition: program.skill },
        };
    }

    const normal = createNormal();
    const mode =
        skill.type === "S2" ? createS2(skill, normal.id) : createS3(skill, normal.id, front);

    return {
        action: {
            engagementAttack: null,
            ...period,
            definitions:
                "opening" in mode ? [normal, mode.attack, mode.opening] : [normal, mode.attack],
            select: (battle, self) => ({
                state: battle,
                value: [self.skill.activation?.lifecycle === "ACTIVE" ? mode.attack.id : normal.id],
            }),
        },
        skill: { definition: mode.skill },
    };
}

export function create(parameters: Parameters): Pallas["definition"] {
    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "INSTRUCTOR" }, parameters),
        ...combat(parameters),
        hooks: unblockedAttack(parameters.unblockedScale)
            .merge(birthOfAHero(parameters.hero))
            .merge(goddess(parameters)),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
