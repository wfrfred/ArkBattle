import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createAttack } from "../action.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";
import { createHooks } from "./talent.js";

export type Estelle = Operator & ActionCapability<Estelle> & SkillCapability<Estelle>;

export function create(parameters: Parameters) {
    const { attributes } = parameters;
    const normal = createAttack({
        type: "ATTACK_SPEED",
        beginTicks: 0,
        durationTicks: 30,
        triggers: [{ type: "RELEASE", offsetTicks: 11 }],
        minScale: 0.1,
        maxScale: 1,
    });

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "CENTURION" }, parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal],
        },
        skill: { definition: createSkill(parameters.skill) },
        hooks: createHooks(parameters),
    } satisfies Estelle["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
