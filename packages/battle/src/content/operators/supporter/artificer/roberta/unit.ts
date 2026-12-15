import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createMeleeAttack } from "../../../common/attack.js";
import { supplyHooks } from "../device-supply.js";
import { machine as createMachine } from "./summons/machine/unit.js";
import { createS1, createS2 } from "./skill.js";
import { operatorId, tokenId, type Parameters } from "./parameters.js";

export type Roberta = Operator & ActionCapability<Roberta> & SkillCapability<Roberta>;

export function create(parameters: Parameters) {
    const { attributes, machine } = parameters;
    const attack = createMeleeAttack({
        id: "normal-attack",
        damageType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 46,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
            minScale: 0.1,
            maxScale: 1,
        },
    });

    return {
        ...baseUnit(operatorId, { base: "SUPPORTER", sub: "ARTIFICER" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [attack],
        },
        skill: {
            definition:
                parameters.skill.type === "S1"
                    ? createS1(parameters.skill)
                    : createS2(parameters.skill),
        },
        hooks: supplyHooks(tokenId, machine, (owner) => createMachine(owner, machine)),
    } satisfies Roberta["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
