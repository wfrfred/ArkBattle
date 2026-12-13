import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createMeleeAttack } from "../../../common/attack.js";
import { blockedDefense as blockedDefenseHooks } from "../trait.js";
import { talent } from "./talent.js";
import { createWithTalent } from "../../../common/card.js";
import { createDefenseUp } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2.js";

export type Cuora = Operator & ActionCapability<Cuora> & SkillCapability<Cuora>;

export function create(parameters: Parameters) {
    const { attributes, blockedDefense } = parameters;
    const normal = createMeleeAttack({
        id: "normal-attack",
        damageType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            triggers: [{ type: "RELEASE", offsetTicks: 13 }],
            minScale: 0.1,
            maxScale: 2,
        },
    });

    return {
        ...baseUnit(operatorId, { base: "DEFENDER", sub: "PROTECTOR" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal],
        },
        skill: {
            definition:
                parameters.skill.type === "S1"
                    ? createDefenseUp(parameters.skill)
                    : createS2(parameters.skill),
        },
        hooks: blockedDefenseHooks("cuora/blocked-defense", blockedDefense),
    } satisfies Cuora["definition"];
}

export function createCard(parameters: Parameters) {
    return createWithTalent(parameters, talent(parameters.defenseSpecialization));
}
