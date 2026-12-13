import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createDefenseUp } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createMeleeAttack } from "../../../common/attack.js";
import { blockedDefense } from "../trait.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2.js";
import { talent } from "./talent.js";

export type Bison = Operator & ActionCapability<Bison> & SkillCapability<Bison>;

export function create(parameters: Parameters): Bison["definition"] {
    const { attributes } = parameters;

    return {
        ...baseUnit(operatorId, { base: "DEFENDER", sub: "PROTECTOR" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [
                createMeleeAttack({
                    id: "normal-attack",
                    damageType: "PHYSICAL",
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 35,
                        triggers: [{ type: "RELEASE", offsetTicks: 16 }],
                        minScale: 0.1,
                        maxScale: 1.1,
                    },
                }),
            ],
        },
        skill: {
            definition:
                parameters.skill.type === "S1"
                    ? createDefenseUp(parameters.skill)
                    : createS2(parameters.skill),
        },
        hooks: talent(parameters.talent).merge(
            blockedDefense("bison/blocked-defense", parameters.blockedDefense),
        ),
    } satisfies Bison["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
