import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { withStandaloneSupply, type Loadout } from "../../../common/loadout.js";
import { deviceCard, supplyHooks } from "../device-supply.js";
import { createMeleeAttack } from "../../../common/attack.js";
import { operatorId, tokenId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { device } from "./summons/shield/unit.js";

export type Catherine = Operator & ActionCapability<Catherine> & SkillCapability<Catherine>;

function combat(parameters: Parameters): Pick<Catherine["definition"], "action" | "skill"> {
    const { attributes, skill } = parameters;
    const normal = createMeleeAttack({
        id: "normal-attack",
        damageType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 45,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
            minScale: 0.1,
            maxScale: 1,
        },
    });
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);

    switch (skill.type) {
        case "S1":
            return {
                action: { engagementAttack: null, ...period, definitions: [normal] },
                skill: { definition: createS1(skill) },
            };

        case "S2": {
            const s2 = createS2(skill, normal.id);

            return {
                action: {
                    engagementAttack: null,
                    ...period,
                    definitions: [normal, s2.opening],
                    select: s2.select,
                },
                skill: { definition: s2.definition },
            };
        }
    }
}

export function createLoadout(parameters: Parameters): Loadout<Catherine["definition"]> {
    return {
        unitDefinition: {
            ...baseUnit(operatorId, { base: "SUPPORTER", sub: "ARTIFICER" }, parameters),
            ...combat(parameters),
            hooks: supplyHooks(tokenId, parameters.device.initialStock),
        },
        associatedCards: [deviceCard(parameters.device, device(parameters.device))],
    };
}

export function create(parameters: Parameters): Catherine["definition"] {
    return withStandaloneSupply(createLoadout(parameters));
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
