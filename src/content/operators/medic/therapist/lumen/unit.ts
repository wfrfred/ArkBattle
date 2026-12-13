import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { falloff, moduleX } from "../trait.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { emergency, wish } from "./talent.js";

export type Lumen = Operator & ActionCapability<Lumen> & SkillCapability<Lumen>;

function combat({ attributes, skill }: Parameters): Pick<Lumen["definition"], "action" | "skill"> {
    const period = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    if (skill.type === "S1") {
        const rain = createS1(skill);

        return {
            action: { ...period, definitions: [rain.action] },
            skill: { definition: rain.skill },
        };
    }

    const normal = createNormal();
    if (skill.type === "S2") {
        const downpour = createS2(skill);

        return {
            action: {
                ...period,
                definitions: [normal, downpour.cast],
                select: (battle, self) => ({
                    state: battle,
                    value: self.skill.activation === null ? [normal.id] : [],
                }),
            },
            skill: { definition: downpour.skill },
        };
    }

    const lantern = createS3(skill, normal.id);

    return {
        action: {
            ...period,
            definitions: [normal, lantern.opening, lantern.special, lantern.common],
            select(battle, self) {
                if (self.skill.activation?.lifecycle !== "ACTIVE") {
                    return { state: battle, value: [normal.id] };
                }

                const attacks = [lantern.special.id, lantern.common.id];
                const busy = attacks.some((id) => self.action.actions.get(id)!.execution !== null);

                return { state: battle, value: busy ? [] : attacks };
            },
        },
        skill: { definition: lantern.skill },
    };
}

export function create(parameters: Parameters): Lumen["definition"] {
    const { trait } = parameters;
    let hooks = falloff(trait.near, trait.farScale);
    if (trait.moduleX !== null) {
        hooks = hooks.merge(moduleX(trait.moduleX));
    }
    if (parameters.wish !== null) {
        hooks = hooks.merge(wish(parameters.wish));
    }
    if (parameters.emergency !== null) {
        hooks = hooks.merge(emergency(parameters.emergency));
    }

    return {
        ...baseUnit(operatorId, { base: "MEDIC", sub: "THERAPIST" }, parameters),
        ...combat(parameters),
        hooks,
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
