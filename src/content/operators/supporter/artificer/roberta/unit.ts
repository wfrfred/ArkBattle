import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createMeleeAttack } from "../../../common/melee-attack.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";
import { supplyHooks } from "./summons/machine/supply.js";
import { createS1, createS2 } from "./skill.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Roberta = Operator & ActionCapability<Roberta> & SkillCapability<Roberta>;

export function create(parameters: Parameters) {
    const { attributes, machine } = parameters;
    const attack = createMeleeAttack(
        {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 46,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
            minScale: 0,
            maxScale: 1,
        },
        (battle, source) => selectNormalMeleeTargets(battle, source, source.range.tiles, 1),
    );

    return {
        ...baseUnit(
            operatorId,
            { profession: "SUPPORTER", subProfession: "ARTIFICER" },
            parameters,
        ),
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
        hooks: supplyHooks(machine),
    } satisfies Roberta["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
