import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { dodge } from "../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    setAttackContribution,
    removeAttackContribution,
    hasOffense,
    type Offense,
} from "../../../../../core/unit/capability/offense/index.js";
import {
    entered,
    setHook,
    removeHook,
    update,
    ref,
    optional,
    type Unit,
} from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import { hasVitality, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";

interface Count {
    readonly outputs: number;
}

export function hooks(talent: Parameters["talent"]): Hooks {
    if (talent === null) {
        return Hooks.empty();
    }

    const evade = dodge(talent.chance, ["PHYSICAL"]);
    const unlocked = effects.composeEffect<object, Unit & Vitality, [typeof evade]>(
        {
            id: "brigid/unlocked-talent",
            group: null,
            initialize: () => ({}),
            onEnable: (battle, self) =>
                talent.attack === 0
                    ? battle
                    : update(
                          battle,
                          self.ref.host,
                          optional(
                              hasOffense,
                              setAttackContribution({
                                  id: `@effect/${self.id}/attack`,
                                  group: null,
                                  value: [modifier({ multiplier: talent.attack })],
                              }),
                          ),
                      ),
            onDisable: (battle, self) =>
                talent.attack === 0
                    ? battle
                    : update(
                          battle,
                          self.ref.host,
                          optional(
                              hasOffense,
                              removeAttackContribution(`@effect/${self.id}/attack`),
                          ),
                      ),
        },
        [evade],
    );
    const definition: effects.Definition<Count, Unit & Offense & Vitality> = {
        id: "brigid/output-count",
        group: null,
        initialize: () => ({ outputs: 0 }),
        onEnable(battle, self) {
            const identity = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(damage.sourceOutput, {
                    id: `@effect/${self.id}/output`,
                    priority: 0,
                    invoke(state, _context, value) {
                        const current = identity.get(state);
                        if (
                            current?.lifecycle !== "ACTIVE" ||
                            current.state.outputs >= talent.count
                        ) {
                            return { state, value };
                        }

                        const outputs = current.state.outputs + 1;
                        state = effects.setState(state, identity, { outputs });

                        if (outputs === talent.count) {
                            state = effects.install(state, current.ref.host, unlocked, {
                                source: current.ref.host,
                                scopes: [],
                                enabled: true,
                                resistable: false,
                                durable: false,
                                expiration: { type: "INFINITE" },
                            }).state;

                            state = effects.remove(state, identity, "COMPLETED");
                        }

                        return { state, value };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(damage.sourceOutput, `@effect/${self.id}/output`),
            ),
    };

    return Hooks.empty().set(entered, {
        id: definition.id,
        priority: 0,
        invoke(battle, unit) {
            if (!hasOffense(unit) || !hasVitality(unit)) {
                return { state: battle, value: undefined };
            }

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
