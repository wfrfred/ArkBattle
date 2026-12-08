import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Istina } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const bonus = actions.setIntervalContribution({
        id: skill.id,
        group: null,
        value: [modifier({ addition: skill.intervalDeltaTicks })],
    });
    const remove = actions.removeIntervalContribution(skill.id);

    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => update(battle, host, bonus),
            onEnd: (battle, host) => update(battle, host, remove),
        },
    } satisfies Definition<object, object, Istina>;
}
