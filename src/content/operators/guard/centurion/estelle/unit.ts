import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createAttackUp } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "../action.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2.js";
import { createHooks } from "./talent.js";

export type Estelle = Operator & ActionCapability<Estelle> & SkillCapability<Estelle>;

export function create(parameters: Parameters) {
    const { attributes, skill } = parameters;
    const normal = createNormal({
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 30,
        triggers: [{ type: "RELEASE", offsetTicks: 11 }],
        minScale: 0.1,
        maxScale: 1,
    });

    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "CENTURION" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal],
        },
        skill: {
            definition:
                skill.type === "S1"
                    ? createAttackUp({ ...skill, attack: skill.attackBonus })
                    : createS2(skill),
        },
        hooks: createHooks(parameters),
    } satisfies Estelle["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
