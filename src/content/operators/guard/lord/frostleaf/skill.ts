import * as modifier from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Frostleaf } from "./unit.js";

export function createSkill(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
): skills.Definition<object, object, Frostleaf> {
    const base = {
        id: skill.id,
        sp: skill.sp,
        initialize: <S>(state: S) => ({ state, value: {} }),
    };
    const activation = {
        trigger: "MANUAL" as const,
        cost: skill.cost,
        requirement: skill.cost,
        ignoreRestrictions: [],
    };

    return {
        ...base,
        activation: {
            ...activation,
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (state, host) =>
                update(
                    state,
                    host,
                    actions.setSpeedContribution({
                        id: skill.id,
                        group: null,
                        value: [modifier.create({ addition: skill.speed })],
                    }),
                ),
            onEnd: (state, host) => update(state, host, actions.removeSpeedContribution(skill.id)),
        },
    };
}
