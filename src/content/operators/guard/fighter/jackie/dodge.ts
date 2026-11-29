import type { State } from "../../../../../core/battle/index.js";
import { cancel, receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import { completed } from "../../../../../core/battle/resource/hp/damage/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { replaceIn } from "../../../../../core/common/object.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { createRng } from "../../../../../core/common/rng.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { compose, setHook, update } from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Parameters } from "./parameters.js";
import type { Jackie } from "./unit.js";
import type { create } from "./action.js";

function speedBonus(amount: number): Definition<object, Jackie> {
    const id = "jackie/dodge-speed";

    return {
        id,
        group: { id, type: "EXTEND" },
        initialize: () => ({}),
        onEnable: (state, self) =>
            update(
                state,
                self.ref.host,
                actions.setSpeedContribution({
                    id,
                    group: null,
                    value: [modifier.create({ addition: amount })],
                }),
            ),
        onDisable: (state, self) =>
            update(state, self.ref.host, actions.removeSpeedContribution(id)),
    };
}

export function dodge(parameters: Parameters, counter: ReturnType<typeof create> | null) {
    const { talent, moduleEvadeChance, skill } = parameters;
    const speed = talent === null ? null : speedBonus(talent.attackSpeed);

    return (state: State, host: Ref<Jackie>) => {
        if (talent === null && moduleEvadeChance === 0 && skill.type !== "FOCUS") {
            return state;
        }

        return update(
            state,
            host,
            compose(
                setHook(receiving, {
                    id: "jackie/physical-dodge",
                    priority: 0,
                    accepts: (_state, context, pending) =>
                        context.type === "DAMAGE" &&
                        context.request.nature !== "LOSS" &&
                        context.calculated.type === "PHYSICAL" &&
                        pending.type !== "CANCELLED",
                    invoke(state, context, pending) {
                        const focused =
                            skill.type === "FOCUS" &&
                            host.get(state)?.skill.activation?.lifecycle === "ACTIVE";
                        const rng = createRng(state.execution.rngState);

                        for (const chance of [
                            talent?.evadeChance ?? 0,
                            moduleEvadeChance,
                            focused ? skill.evadeChance : 0,
                        ]) {
                            if (chance > 0 && rng.chance(chance)) {
                                const result = cancel(pending, "MISS", context.forbidden);
                                if (result.type === "CANCELLED") {
                                    return {
                                        state: replaceIn(
                                            state,
                                            ["execution", "rngState"],
                                            rng.state(),
                                        ),
                                        value: result,
                                    };
                                }
                            }
                        }

                        return {
                            state: replaceIn(state, ["execution", "rngState"], rng.state()),
                            value: pending,
                        };
                    },
                }),
                setHook(completed, {
                    id: "jackie/after-dodge",
                    priority: 0,
                    accepts: (_state, { request, outcome }) =>
                        request.target === host &&
                        outcome.type === "CANCELLED" &&
                        outcome.received.type === "CANCELLED" &&
                        outcome.received.reason === "MISS",
                    invoke(state) {
                        if (speed && talent) {
                            state = install(state, host, speed, {
                                source: host,
                                scopes: [],
                                expiration: {
                                    type: "DEADLINE",
                                    tick: state.tick + talent.durationTicks,
                                },
                                enabled: true,
                            }).state;
                        }

                        const unit = host.get(state);
                        if (counter && unit?.skill.activation?.lifecycle === "ACTIVE") {
                            const action = unit.action.actions.get(counter)!;
                            state = actions.start(state, ref(action)).state;
                        }

                        return { state, value: undefined };
                    },
                }),
            ),
        );
    };
}
