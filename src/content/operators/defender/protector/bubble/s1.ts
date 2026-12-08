import { create as modifier } from "../../../../../core/common/modifier.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { update } from "../../../../../core/unit/index.js";
import type { Bubble } from "./unit.js";
import type { Parameters } from "./parameters.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
): skills.Definition<object, object, Bubble> {
    const { id, sp, cost, durationTicks, defense } = skill;
    const bonus = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: defense })],
    });
    const clear = vitality.removeContribution("defense", id);

    const activation = {
        trigger: "MANUAL" as const,
        startup: null,
        requirement: cost,
        cost,
        ignoreRestrictions: [],
        initialize: () => ({ state: {}, duration: { type: "TIME" as const, durationTicks } }),
    };

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            ...activation,
            onStart: (state, host) => update(state, host, bonus),
            onEnd: (state, host) => update(state, host, clear),
        },
    } satisfies skills.Definition<object, object, Bubble>;
}
