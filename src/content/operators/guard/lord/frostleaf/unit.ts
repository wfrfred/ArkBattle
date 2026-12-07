import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createTalent } from "./talent.js";
import { artsDamage } from "../module.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Frostleaf = Operator &
    actions.ActionCapability<Frostleaf> &
    skills.SkillCapability<Frostleaf>;

function combat(parameters: Parameters, talent: ReturnType<typeof createTalent>) {
    const { skill, rangedScale } = parameters;

    switch (skill.type) {
        case "S1":
            return createS1(skill, rangedScale, talent);

        case "S2":
            return createS2(skill, rangedScale, talent);
    }
}

export function create(parameters: Parameters): Frostleaf["definition"] {
    const { attributes, baseAttackTimeDelta, artsScale } = parameters;
    const talent = createTalent(parameters.cold);
    const selected = combat(parameters, talent);

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "LORD" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(
                attributes.attackSpeed,
                attributes.baseAttackTime + baseAttackTimeDelta,
            ),
            definitions: [selected.action],
        },
        skill: { definition: selected.skill },
        hooks: artsDamage(artsScale),
    } satisfies Frostleaf["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
