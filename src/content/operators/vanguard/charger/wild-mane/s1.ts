import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { WildMane } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
): skills.Definition<object, object, WildMane> {
    const { id, sp, durationTicks } = skill;
    const cost = 0;
    const base = {
        id,
        initialize: (state: BattleState) => ({ state, value: {} }),
    };
    const activation = {
        requirement: cost,
        cost,
        ignoreRestrictions: [],
        initialize: () => ({ state: {}, duration: { type: "TIME" as const, durationTicks } }),
    };

    const boost = actions.setSpeedContribution({
        id,
        group: null,
        value: [modifier({ addition: skill.speed })],
    });
    const clear = actions.removeSpeedContribution(id);

    return {
        ...base,
        sp,
        activation: {
            ...activation,
            trigger: "PASSIVE",
            startup: null,
            onStart: (state, host) => update(state, host, boost),
            onEnd: (state, host) => update(state, host, clear),
        },
    };
}
