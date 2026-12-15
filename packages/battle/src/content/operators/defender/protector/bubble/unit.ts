import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createMeleeAttack } from "../../../common/attack.js";
import { blockedDefense as blockedDefenseHooks } from "../trait.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createDefenseUp } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { talent } from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2.js";

export type Bubble = Operator & ActionCapability<Bubble> & SkillCapability<Bubble>;

export function create(parameters: Parameters) {
    const { attributes, blockedDefense } = parameters;
    const normal = createMeleeAttack({
        id: "normal-attack",
        damageType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            triggers: [{ type: "RELEASE", offsetTicks: 11 }],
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
        hooks: talent(parameters.talent).merge(
            blockedDefenseHooks("bubble/blocked-defense", blockedDefense),
        ),
    } satisfies Bubble["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
