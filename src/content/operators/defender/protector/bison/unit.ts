import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { normalAttack } from "../action.js";
import { blockedDefense } from "../trait.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";
import { talent } from "./talent.js";

export type Bison = Operator & ActionCapability<Bison> & SkillCapability<Bison>;

export function create(parameters: Parameters): Bison["definition"] {
    const { attributes } = parameters;

    return {
        ...baseUnit(operatorId, { profession: "DEFENDER", subProfession: "PROTECTOR" }, parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [
                normalAttack({
                    durationTicks: 35,
                    triggers: [{ type: "RELEASE", offsetTicks: 16 }],
                }),
            ],
        },
        skill: { definition: createSkill(parameters.skill) },
        hooks: talent(parameters.talent).merge(
            blockedDefense("bison/blocked-defense", parameters.blockedDefense),
        ),
    } satisfies Bison["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
