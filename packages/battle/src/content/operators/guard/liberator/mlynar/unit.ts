import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import * as startup from "../../../../common/actions/startup.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createWithTalent } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { initialBlock } from "../trait.js";
import { startupId } from "./mode.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { ranger, retaliation } from "./talent.js";

export type Mlynar = Operator & ActionCapability<Mlynar> & SkillCapability<Mlynar>;

function createMode(parameters: Parameters) {
    const { skill } = parameters;

    switch (skill.type) {
        case "S1":
            return createS1(parameters.charge, skill);

        case "S2":
            return createS2(parameters, skill);

        case "S3":
            return createS3(parameters, skill);
    }
}

export function create(parameters: Parameters): Mlynar["definition"] {
    const { attributes } = parameters;
    const { attack, definition } = createMode(parameters);

    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "LIBERATOR" }, parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions: [startup.create(startupId, 10), attack],
            select: (battle, self) => ({
                state: battle,
                value: self.skill.activation?.lifecycle === "ACTIVE" ? [attack.id] : [],
            }),
        },
        skill: { definition },
        hooks: ranger(parameters.ranger).merge(retaliation(parameters.retaliation)),
    };
}

export function createCard(parameters: Parameters) {
    return createWithTalent(parameters, initialBlock);
}
