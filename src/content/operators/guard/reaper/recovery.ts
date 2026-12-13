import type { State as BattleState } from "../../../../core/battle/index.js";
import { sourceOutput, type Request } from "../../../../core/battle/resource/hp/damage/index.js";
import * as hp from "../../../../core/battle/resource/hp/healing/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { install, setState, type Definition, type Effect } from "../../../../core/effect/index.js";
import { healFree } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import {
    hasBlocker,
    resolveCapacity,
    type Blocker,
} from "../../../../core/unit/capability/blocking/blocker/index.js";
import { entered, setHook, removeHook, update, type Unit } from "../../../../core/unit/index.js";
import { hasElemental, type Elemental } from "../../../../core/unit/capability/elemental/index.js";
import { hasVitality, type Vitality } from "../../../../core/unit/capability/vitality/index.js";

export interface OutputRecoveryState {
    readonly window: { readonly due: number; readonly count: number } | null;
    readonly pending: number;
    readonly next: number;
}

export type RecoveryHost = Unit & Blocker & Vitality & Elemental;

export type OutputRecoveryEffect = Effect<OutputRecoveryState, RecoveryHost>;

export type OutputRecoveryDefinition = Definition<OutputRecoveryState, RecoveryHost>;

export type Recovery = (battle: BattleState, host: Ref<RecoveryHost>) => BattleState;

const windowTicks = secondsToTicks(0.05);
const intervalTicks = secondsToTicks(0.12);

function flush(state: OutputRecoveryState, tick: number): OutputRecoveryState {
    return state.window !== null && state.window.due <= tick
        ? { ...state, window: null, pending: state.pending + state.window.count }
        : state;
}

type Eligible = (request: Request) => boolean;

export function outputRecovery(
    id: string,
    recover: Recovery,
    eligible: Eligible,
): OutputRecoveryDefinition {
    return {
        id,
        group: null,
        initialize: () => ({ window: null, pending: 0, next: 0 }),
        onEnable(battle, self) {
            const identity = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(sourceOutput, {
                    id: `@effect/${self.id}/output`,
                    priority: 0,
                    invoke(battle, { request }, value) {
                        if (!eligible(request)) {
                            return { state: battle, value };
                        }

                        const effect = identity.get(battle);
                        const host = self.ref.host.get(battle);
                        if (effect?.lifecycle !== "ACTIVE" || host?.lifecycle !== "ACTIVE") {
                            return { state: battle, value };
                        }

                        const state = flush(effect.state, battle.tick);
                        const capacity = resolveCapacity(host.definition.blocker, host.blocker);
                        const window = state.window ?? { due: battle.tick + windowTicks, count: 0 };

                        return {
                            state: setState(battle, identity, {
                                ...state,
                                window: { ...window, count: Math.min(capacity, window.count + 1) },
                            }),
                            value,
                        };
                    },
                }),
            );
        },
        onDisable(battle, self) {
            return update(
                battle,
                self.ref.host,
                removeHook(sourceOutput, `@effect/${self.id}/output`),
            );
        },
        onTick(battle, self) {
            const state = flush(self.state, battle.tick);
            const identity = ref(self);
            if (state.pending > 0 && battle.tick >= state.next) {
                battle = setState(battle, identity, {
                    ...state,
                    pending: state.pending - 1,
                    next: state.pending > 1 ? battle.tick + intervalTicks : battle.tick,
                });

                return recover(battle, self.ref.host);
            }

            return state === self.state ? battle : setState(battle, identity, state);
        },
    };
}

export function recoveryHooks<S extends object>(effect: Definition<S, RecoveryHost>): Hooks {
    return Hooks.empty().set(entered, {
        id: effect.id,
        priority: 0,
        invoke(battle, self) {
            if (!hasBlocker(self) || !hasVitality(self) || !hasElemental(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);

            return {
                state: install(battle, host, effect, {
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

export function traitHooks(amount: number, eligible: Eligible): Hooks {
    return recoveryHooks(
        outputRecovery(
            "reaper/attack-healing",
            (battle, host) => {
                const request: hp.Request = {
                    source: host,
                    target: host,
                    parameters: { power: amount, multiplier: 1 },
                };

                return hp.heal(battle, request).state;
            },
            eligible,
        ),
    ).set(entered, {
        id: "reaper/heal-free",
        priority: 0,
        invoke(battle, self) {
            return {
                state: install(battle, ref(self), healFree, {
                    source: ref(self),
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
