import * as modifier from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { accepts, type createAttack } from "./action.js";
import type { Parameters } from "./parameters.js";
import type { Frostleaf } from "./unit.js";

export function createSkill(
    skill: Parameters["skill"],
    attack: ReturnType<typeof createAttack>,
): skills.Definition<object, object, Frostleaf> {
    const base = {
        id: skill.id,
        sp: skill.sp,
        initialize: <S>(state: S) => ({ state, value: {} }),
    };
    const activation = {
        trigger: skill.trigger,
        cost: skill.cost,
        requirement: skill.cost,
        ignoreRestrictions: [],
    };
    if (skill.type === "S1") {
        return {
            ...base,
            activation: {
                ...activation,
                initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
                accepts: (state, host) => accepts(state, host, attack),
            },
        };
    }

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
