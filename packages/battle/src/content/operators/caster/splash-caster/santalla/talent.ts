import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { resistance } from "../../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    hasOffense,
    setAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import {
    entered,
    ref,
    setHook,
    removeHook,
    tick,
    update,
    compose,
} from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function bornInWinter(talent: Parameters["talent"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    const id = "santalla/born-in-winter";
    const provider = resistance(talent.resistance);
    const activate = compose(
        removeHook(tick, id),
        setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: talent.attack })],
        }),
    );

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, unit) {
            if (!hasOffense(unit)) {
                return { state: battle, value: undefined };
            }

            const host = ref(unit);
            const due = battle.tick + talent.delayTicks;

            return {
                state: update(
                    battle,
                    host,
                    setHook(tick, {
                        id,
                        priority: 0,
                        accepts: (state) => state.tick >= due,
                        invoke(state) {
                            state = update(state, host, activate);

                            return {
                                state: effects.install(state, host, provider, {
                                    source: host,
                                    scopes: [],
                                    enabled: true,
                                    resistable: false,
                                    durable: true,
                                    expiration: { type: "INFINITE" },
                                }).state,
                                value: undefined,
                            };
                        },
                    }),
                ),
                value: undefined,
            };
        },
    });
}
