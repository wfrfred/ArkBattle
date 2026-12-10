import * as modifier from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { createNormal } from "../attack.js";
import { initialDrones, type DroneSlots } from "../drone.js";
import { createNormalVolley, normalTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Kjera } from "./unit.js";

export function createS1(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const action = createNormal<Kjera, DroneSlots>(
        () => initialDrones(1),
        createNormalVolley<DroneSlots>(parameters),
        normalTiming,
    );
    const bonus = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier.create({ multiplier: skill.attackBonus })],
    });
    const clear = offense.removeAttackContribution(skill.id);
    const definition: Definition<object, object, Kjera> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => update(battle, host, bonus),
            onEnd: (battle, host) => update(battle, host, clear),
        },
    };

    return { action, skill: definition, definitions: [action] };
}
