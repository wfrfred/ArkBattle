import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import * as startup from "../../../../common/actions/startup.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as operatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal, createRestore, createBubbles, select } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";

export type Haruka = Operator & ActionCapability<Haruka> & SkillCapability<Haruka>;

function selectedSkill(parameters: Parameters) {
    const { skill } = parameters;
    const opening = startup.create("haruka/begin", skill.type === "S1" ? 10 : 8);
    const startupActions = [opening];

    switch (skill.type) {
        case "S1":
            return { definition: createS1(skill, opening.id), startupActions };

        case "S2":
            return { definition: createS2(skill, opening.id), startupActions };

        case "S3":
            return { definition: createS3(parameters, skill, opening.id), startupActions };
    }
}

export function create(parameters: Parameters): Haruka["definition"] {
    const { definition, startupActions } = selectedSkill(parameters);

    return {
        ...baseUnit(operatorId, { base: "SUPPORTER", sub: "ABJURER" }, parameters),
        hooks: Hooks.empty(),
        action: {
            engagementAttack: null,
            ...actionAttributes(
                parameters.attributes.attackSpeed,
                parameters.attributes.baseAttackTime,
            ),
            definitions: [
                createNormal(parameters),
                createRestore(parameters),
                createBubbles(parameters),
                ...startupActions,
            ],
            select,
        },
        skill: { definition },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return operatorCard({ cost, redeployTime, placement: position });
}
