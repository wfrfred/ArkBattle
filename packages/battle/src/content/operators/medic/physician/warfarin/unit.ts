import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal, createS1 } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2.js";
import { createHooks } from "./talent.js";

export type Warfarin = Operator & ActionCapability<Warfarin> & SkillCapability<Warfarin>;

function combat({
    attributes,
    skill,
}: Parameters): Pick<Warfarin["definition"], "action" | "skill"> {
    const period = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    if (skill.type === "S1") {
        const bandage = createS1(skill);

        return {
            action: { ...period, definitions: [bandage.action] },
            skill: { definition: bandage.skill },
        };
    }

    const normal = createNormal();
    const plasma = createS2(skill);

    return {
        action: {
            ...period,
            definitions: [normal, plasma.cast],
            select: (battle, self) => ({
                state: battle,
                value: self.skill.activation === null ? [normal.id] : [],
            }),
        },
        skill: { definition: plasma.skill },
    };
}

export function create(parameters: Parameters): Warfarin["definition"] {
    return {
        ...baseUnit(operatorId, { base: "MEDIC", sub: "MEDIC" }, parameters),
        ...combat(parameters),
        hooks: createHooks(parameters),
    } satisfies Warfarin["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
