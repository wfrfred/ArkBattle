import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { select } from "../action.js";
import { createNormal } from "./attack.js";
import { createS1, createS2 } from "./skill.js";
import { operatorId, type Parameters } from "./parameters.js";
import { hooks } from "./talent.js";

export type Quercus = Operator & ActionCapability<Quercus> & SkillCapability<Quercus>;

export function create(parameters: Parameters): Quercus["definition"] {
    const s = parameters.skill;
    const normal = createNormal();
    const restore =
        s.type === "S1"
            ? createS1(s, parameters.healScale, normal)
            : createS2(s, parameters.healScale, normal);

    return {
        ...baseUnit(operatorId, { base: "SUPPORTER", sub: "ABJURER" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(
                parameters.attributes.attackSpeed,
                parameters.attributes.baseAttackTime,
            ),
            definitions: [normal, restore.action],
            select: select(normal.id, restore.action.id),
        },
        skill: { definition: restore.skill },
        hooks: hooks(parameters),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
