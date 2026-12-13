import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3/index.js";
import { talentHooks } from "./talent.js";

export { createRosterEffects } from "./talent.js";

export type Lappland = Operator & ActionCapability<Lappland> & SkillCapability<Lappland>;

function createProgram(parameters: Parameters) {
    const { skill } = parameters;

    switch (skill.type) {
        case "S1":
            return createS1(parameters, skill);

        case "S2":
            return createS2(parameters, skill);

        case "S3":
            return createS3(parameters, skill);
    }
}

export function create(parameters: Parameters): Lappland["definition"] {
    const { attributes } = parameters;
    const program = createProgram(parameters);

    return {
        ...baseUnit(operatorId, { base: "CASTER", sub: "MECH_ACCORD_CASTER" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [program.action],
            select: (battle) => ({ state: battle, value: [program.action.id] }),
        },
        skill: { definition: program.skill },
        hooks: talentHooks(parameters),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
