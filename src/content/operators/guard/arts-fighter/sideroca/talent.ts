import { targetKilled } from "../../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import {
    composeEffect,
    install,
    remove,
    setState,
    type Definition,
} from "../../../../../core/effect/index.js";
import { resistance } from "../../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    entered,
    ref,
    update,
    setHook,
    removeHook,
    type Unit,
} from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

type Host = Unit & actions.ActionCapability;

const id = "sideroca/mercenary-endurance";

function endurance(talent: NonNullable<Parameters["talent"]>) {
    const speed = {
        id: `${id}/bonus`,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                actions.setSpeedContribution({
                    id,
                    group: null,
                    value: [modifier({ addition: talent.speed })],
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, actions.removeSpeedContribution(id)),
    } satisfies Definition<object, Host>;
    const bonus = composeEffect(speed, [resistance(talent.resistance)]);

    return {
        id,
        group: null,
        initialize: () => ({ remaining: talent.kills }),
        onEnable(battle, self) {
            const identity = ref(self);
            const host = self.ref.host;

            return update(
                battle,
                host,
                setHook(targetKilled, {
                    id: `@effect/${self.id}/kill-count`,
                    priority: 0,
                    invoke(state) {
                        const current = identity.get(state);
                        if (
                            current?.lifecycle !== "ACTIVE" ||
                            host.get(state)?.lifecycle !== "ACTIVE"
                        ) {
                            return { state, value: undefined };
                        }
                        if (current.state.remaining > 1) {
                            return {
                                state: setState(state, identity, {
                                    remaining: current.state.remaining - 1,
                                }),
                                value: undefined,
                            };
                        }

                        state = remove(state, identity, "DEPLETED");

                        return {
                            state: install(state, host, bonus, {
                                source: host,
                                scopes: [],
                                resistable: false,
                                durable: false,
                                expiration: { type: "INFINITE" },
                                enabled: true,
                            }).state,
                            value: undefined,
                        };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(targetKilled, `@effect/${self.id}/kill-count`),
            ),
    } satisfies Definition<{ readonly remaining: number }, Host>;
}

export function createHooks(talent: Parameters["talent"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    const definition = endurance(talent);

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, unit) {
            if (!actions.hasAction(unit)) {
                return { state: battle, value: undefined };
            }

            return {
                state: install(battle, ref(unit), definition, {
                    source: ref(unit),
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });
}
