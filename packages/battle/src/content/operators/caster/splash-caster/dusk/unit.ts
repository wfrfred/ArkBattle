import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { createPrepared } from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { withStandaloneSupply, type Loadout } from "../../../common/loadout.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { finishingTouch, freelingCard } from "./summons/deployment.js";
import { mastery } from "./talent.js";

export type Dusk = Operator & ActionCapability<Dusk> & SkillCapability<Dusk>;

export function createLoadout(parameters: Parameters): Loadout<Dusk["definition"]> {
    const { attributes, skill, freeling } = parameters;
    const associatedCards = freeling === null ? [] : [freelingCard(freeling, parameters.mastery)];
    const hooks = mastery(parameters.mastery);
    const base = {
        ...baseUnit(operatorId, { base: "CASTER", sub: "SPLASH_CASTER" }, parameters),
        hooks: freeling === null ? hooks : finishingTouch(hooks),
    };
    const period = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    const normal = createNormal(freeling);
    if (skill.type === "S1") {
        const replacement = createS1(skill, normal, freeling);

        return {
            unitDefinition: {
                ...base,
                action: { ...period, definitions: [replacement.action] },
                skill: { definition: replacement.skill },
            },
            associatedCards,
        };
    }

    const mode =
        skill.type === "S2"
            ? createS2(skill, normal.id, freeling)
            : createS3(skill, normal.id, freeling!);

    return {
        unitDefinition: {
            ...base,
            action: {
                ...period,
                definitions: [createPrepared(normal), mode.action],
                select: (state, self) => ({
                    state,
                    value: [
                        self.skill.activation?.lifecycle === "ACTIVE" ? mode.action.id : normal.id,
                    ],
                }),
            },
            skill: { definition: mode.definition },
        },
        associatedCards,
    };
}

export function create(parameters: Parameters): Dusk["definition"] {
    return withStandaloneSupply(createLoadout(parameters));
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
