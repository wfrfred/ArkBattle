import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createMeleeAttack } from "../../../common/attack.js";
import { blockedDefense as blockedDefenseHooks } from "../trait.js";
import { talent } from "./talent.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1, createS2 } from "./skill.js";

export type Cuora = Operator & ActionCapability<Cuora> & SkillCapability<Cuora>;

export function create(parameters: Parameters) {
    const { attributes, blockedDefense, defenseSpecialization } = parameters;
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
                    ? createS1(parameters.skill)
                    : createS2(parameters.skill),
        },
        hooks: talent(defenseSpecialization).merge(
            blockedDefenseHooks("cuora/blocked-defense", blockedDefense),
        ),
    } satisfies Cuora["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
