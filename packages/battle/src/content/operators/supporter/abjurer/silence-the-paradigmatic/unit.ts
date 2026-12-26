import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import * as startup from "../../../../common/actions/startup.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as operatorCard } from "../../../common/card.js";
import * as uses from "../../../common/skill-uses.js";
import { withStandaloneSupply, type Loadout } from "../../../common/loadout.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as abjurer from "../action.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { nightlightCard } from "./summons/nightlight.js";

export type Silence = Operator & ActionCapability<Silence> & SkillCapability<Silence>;

function selectedSkill(parameters: Parameters) {
    const { skill } = parameters;

    switch (skill.type) {
        case "S1":
            return { definition: createS1(parameters, skill), startupActions: [] };

        case "S2":
            return { definition: createS2(parameters, skill), startupActions: [] };

        case "S3": {
            const opening = startup.create("silence-the-paradigmatic/protocol-begin", 5);

            return {
                definition: createS3(parameters, skill, opening.id),
                startupActions: [opening],
            };
        }
    }
}

export function createLoadout(parameters: Parameters): Loadout<Silence["definition"]> {
    const skill = parameters.skill;
    const normal = abjurer.createNormal(
        "projectile_chr_slent2",
        8,
        abjurer.timing(20, 1),
        parameters.limit,
    );
    const restore = abjurer.createRestore(
        `projectile_chr_slent2_${skill.type.toLowerCase()}`,
        8,
        abjurer.timing(skill.type === "S1" ? 20 : 19, null),
        parameters.limit,
        parameters.healScale,
    );
    const { definition, startupActions } = selectedSkill(parameters);

    return {
        associatedCards: skill.type === "S2" ? [nightlightCard(skill.nightlight)] : [],
        unitDefinition: {
            ...baseUnit(operatorId, { base: "SUPPORTER", sub: "ABJURER" }, parameters),
            hooks: Hooks.empty(),
            action: {
                engagementAttack: null,
                ...actionAttributes(
                    parameters.attributes.attackSpeed,
                    parameters.attributes.baseAttackTime,
                ),
                definitions: [normal, restore, ...startupActions],
                select: abjurer.select(normal.id, restore.id),
            },
            skill: { definition },
        },
    };
}

export function create(parameters: Parameters): Silence["definition"] {
    return withStandaloneSupply(createLoadout(parameters));
}

export function createCard(parameters: Parameters) {
    const { cost, redeployTime } = parameters.attributes;
    const base = operatorCard({ cost, redeployTime, placement: parameters.position });

    return parameters.skill.type === "S3" ? uses.limited(base) : base;
}
