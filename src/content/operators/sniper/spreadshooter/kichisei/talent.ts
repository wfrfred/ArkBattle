import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { targetKilled } from "../../../../../core/battle/resource/hp/decrease.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasRank, side } from "../../../../../core/unit/capability/classification/index.js";
import {
    compose,
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

interface State {
    readonly defeated: readonly string[];
}

const enemy = side("ENEMY");

export function hooks(talent: Parameters["talent"]): Hooks {
    if (talent === null) {
        return Hooks.empty();
    }

    const definition: effects.Definition<State, Unit> = {
        id: "kichisei/kill-streak",
        group: null,
        initialize: () => ({ defeated: [] }),
        onEnable(battle, self) {
            const identity = ref(self);
            const id = `@effect/${self.id}/kill-streak`;

            return update(
                battle,
                self.ref.host,
                compose(
                    setHook(targetKilled, {
                        id,
                        priority: 0,
                        invoke(state, { unit }) {
                            const current = identity.get(state);
                            if (
                                current?.lifecycle !== "ACTIVE" ||
                                !enemy(unit) ||
                                !hasRank(unit) ||
                                current.state.defeated.length >= talent.maxStacks ||
                                current.state.defeated.includes(unit.definition.id)
                            ) {
                                return { state, value: undefined };
                            }

                            return {
                                state: effects.setState(state, identity, {
                                    defeated: [...current.state.defeated, unit.definition.id],
                                }),
                                value: undefined,
                            };
                        },
                    }),
                    setHook(damage.sourceOutput, {
                        id,
                        priority: 0,
                        invoke(state, _context, value) {
                            const count = identity.get(state)?.state.defeated.length ?? 0;

                            return { state, value: value * (1 + count * talent.scale) };
                        },
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/kill-streak`;

            return update(
                battle,
                self.ref.host,
                compose(removeHook(targetKilled, id), removeHook(damage.sourceOutput, id)),
            );
        },
    };

    return Hooks.empty().set(entered, {
        id: definition.id,
        priority: 0,
        invoke(battle, unit) {
            const host = ref(unit);

            return {
                state: effects.install(battle, host, definition, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state,
                value: undefined,
            };
        },
    });
}
