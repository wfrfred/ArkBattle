import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createDefenseUp } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as trait from "../trait.js";
import { createNormal } from "./attack.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3/index.js";
import * as talent from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Mudrock = Operator & ActionCapability<Mudrock> & SkillCapability<Mudrock>;

export type Definition = Mudrock["definition"];

export function create(parameters: Parameters): Definition {
    const { attributes } = parameters;
    const normal = createNormal();
    const actionBase = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    const base = {
        ...baseUnit(
            operatorId,
            { base: "DEFENDER", sub: "JUGGERNAUT" },
            {
                ...parameters,
                range: parameters.normalAttack.range,
            },
        ),
        hooks: talent
            .shieldHooks(parameters.shield)
            .merge(talent.sarkazResistance(parameters.sarkazResistance))
            .merge(trait.hooks(parameters.blockedDamageScale)),
    };
    if (parameters.skill.type === "S1") {
        return {
            ...base,
            action: { engagementAttack: null, ...actionBase, definitions: [normal] },
            skill: { definition: createDefenseUp(parameters.skill) },
        } satisfies Definition;
    }

    if (parameters.skill.type === "S3") {
        const program = createS3(parameters.skill, normal);

        return {
            ...base,
            action: {
                engagementAttack: null,
                ...actionBase,
                definitions: [normal, program.action],
                select: program.select,
            },
            skill: { definition: program.definition },
        } satisfies Definition;
    }

    const special = createS2(parameters.skill, normal);

    return {
        ...base,
        action: {
            engagementAttack: null,
            ...actionBase,
            definitions: [normal, special.action],
            select: (battle, self) => ({
                state: battle,
                value: [self.skill.activation === null ? normal.id : special.action.id],
            }),
        },
        skill: { definition: special.skill },
    } satisfies Definition;
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
