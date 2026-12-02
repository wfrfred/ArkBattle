import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { update } from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { accepts, type create as attack } from "./action.js";
import type { Parameters } from "./parameters.js";
import type { Jackie } from "./unit.js";

function base(skill: Parameters["skill"]) {
    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (state: BattleState) => ({ state, value: {} }),
    };
}

function activation(skill: Parameters["skill"]) {
    return {
        trigger: skill.trigger,
        requirement: skill.cost,
        cost: skill.cost,
        ignoreRestrictions: [],
    };
}

export function createJab(
    skill: Extract<Parameters["skill"], { type: "JAB" }>,
    normal: ReturnType<typeof attack>,
): SkillDefinition<object, object, Jackie> {
    return {
        ...base(skill),
        activation: {
            ...activation(skill),
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            accepts: (state, host) => accepts(state, host, normal),
        },
    };
}

export function createFocus(
    skill: Extract<Parameters["skill"], { type: "FOCUS" }>,
    normal: ReturnType<typeof attack>,
    counter: ReturnType<typeof attack>,
): SkillDefinition<object, object, Jackie> {
    const id = skill.id;
    const apply = actions.setIntervalContribution({
        id,
        group: null,
        value: [modifier.create({ finalScaler: skill.intervalScale })],
    });
    const clear = actions.removeIntervalContribution(id);

    return {
        ...base(skill),
        activation: {
            ...activation(skill),
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(state, host, self) {
                const current = host.get(state)!.action.actions.get(normal)!.execution;
                if (current?.lifecycle === "ACTIVE") {
                    state = actions.cancel(state, ref(current), "INTERRUPTED");
                }
                if (
                    ref(self).get(state)?.lifecycle !== "ACTIVE" ||
                    host.get(state)?.lifecycle !== "ACTIVE"
                ) {
                    return state;
                }

                state = update(state, host, apply);

                return actions.clearCooldown(
                    state,
                    ref(host.get(state)!.action.actions.get(counter)!),
                );
            },
            onEnd(state, host) {
                const current = host.get(state)!.action.actions.get(counter)!.execution;
                if (current?.lifecycle === "ACTIVE") {
                    state = actions.cancel(state, ref(current), "INTERRUPTED");
                }

                return update(state, host, clear);
            },
        },
    };
}
