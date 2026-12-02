import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { normalAttack } from "../action.js";
import { blockedDefense as blockedDefenseHooks } from "../trait.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { talent } from "./effect.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";

export type Bubble = Operator & ActionCapability<Bubble> & SkillCapability<Bubble>;

export function create(parameters: Parameters) {
    const { attributes, blockedDefense } = parameters;
    const normal = normalAttack({ durationTicks: 30, releaseTicks: 11 });

    return {
        ...baseUnit(operatorId, { profession: "DEFENDER", subProfession: "PROTECTOR" }, parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal],
        },
        skill: { definition: createSkill(parameters.skill) },
        hooks: talent(parameters.talent).merge(
            blockedDefenseHooks("bubble/blocked-defense", blockedDefense),
        ),
    } satisfies Bubble["definition"];
}
