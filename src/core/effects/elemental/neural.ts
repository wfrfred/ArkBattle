import { update } from "../../unit/operations.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../tick.js";
import * as units from "../../unit/query.js";
import * as effects from "../../effect/index.js";
import { ref } from "../../effect/effect.js";
import type { Unit } from "../../unit/unit.js";
import type { Definition as EffectDefinition } from "../../effect/definition.js";
import { stun } from "../control.js";
import { controlRestrictions, interruptForEffect } from "../control/restrictions.js";
import type { Restriction } from "../../restriction.js";
import { hasAction, type Action } from "../../unit/capability/action/capability.js";
import { beforeRelease } from "../../unit/capability/action/release.js";
import { setHook, removeHook } from "../../unit/hook.js";
import { Type } from "../../unit/capability/elemental/capability.js";
import { hurt } from "./damage.js";
import * as burst from "../../unit/capability/elemental/burst.js";
import {
    acquired,
    remainingResistance,
    resolveResistance,
    type Resistance,
} from "../resistance.js";
import { compose } from "../../unit/change.js";
import type { State as BattleState } from "../../battle/state.js";

export interface StunParameters {
    readonly durationTicks: number;
    readonly stunDurationTicks: number;
    readonly damage: number;
}

export interface ParalysisParameters {
    readonly durationTicks: number;
    readonly damage: number;
    readonly paralysisStacks: number;
}

const palsyingRestriction: Restriction<unknown> = { allows: () => false };

export const palsying: EffectDefinition<object, Unit> = {
    id: "elemental/neural/palsying",
    group: null,
    initialize: () => ({}),
    onEnable(battle, self) {
        battle = update(
            battle,
            self.ref.host,
            controlRestrictions(`@effect/${self.id}/palsying`, true, palsyingRestriction),
        );

        return interruptForEffect(battle, self);
    },
    onDisable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            controlRestrictions(`@effect/${self.id}/palsying`, false, palsyingRestriction),
        ),
};

export function createStun(parameters: StunParameters): burst.Definition {
    return burst.create<burst.State>({
        id: "elemental/neural-stun/burst",
        durationTicks: parameters.durationTicks,
        initialize: () => ({ type: Type.NEURAL }),
        onInstall(battle, self) {
            const reference = ref(self);
            battle = effects.install(battle, self.ref.host, stun, {
                source: null,
                scopes: [],
                expiration: {
                    type: "DURATION",
                    duration: parameters.stunDurationTicks,
                    remaining: parameters.stunDurationTicks,
                    rate: [],
                },
                resistable: true,
                enabled: true,
            }).state;
            const current = burst.availableHost(battle, reference);

            if (current !== undefined) {
                battle = hurt(battle, current, "TRUE", parameters.damage, "NONE", false);
            }

            return battle;
        },
    });
}

export const paralysisMechanism = { id: "elemental/neural/paralysis" } as const;

interface ParalysisState {
    readonly used: number;
    readonly decayAt: number | null;
}

const canDecay = ({ ordinary, abnormal }: Resistance): boolean => ordinary !== null || abnormal > 0;

function nextDecay(battle: BattleState, resistance: Resistance): number {
    const interval = Math.min(10, Math.max(0.03, 10 * remainingResistance(resistance)));

    return battle.tick + secondsToTicks(interval);
}

function startDecay(
    battle: BattleState,
    self: effects.Effect<ParalysisState, Unit & Action>,
    ordinaryStart: boolean,
): BattleState {
    if (self.state.decayAt !== null) {
        return battle;
    }

    const resistance = resolveResistance(battle, self.ref.host, self.definition);

    // The ordinary START is a named-provider notification, before its ratio
    // becomes effective. At expiry the query must find an eligible provider.
    return ordinaryStart || canDecay(resistance)
        ? effects.setState(battle, ref(self), {
              ...self.state,
              decayAt: nextDecay(battle, resistance),
          })
        : battle;
}

export function createParalysis(parameters: ParalysisParameters): burst.Definition {
    const paralysis: EffectDefinition<ParalysisState, Unit & Action> = {
        id: paralysisMechanism.id,
        group: null,
        initialize: () => ({ used: 0, decayAt: null }),
        onEnable: (battle, self) => startDecay(battle, self, false),
        onTick(battle, self) {
            const { used, decayAt } = self.state;
            if (decayAt === null || battle.tick < decayAt) {
                return battle;
            }

            const resistance = resolveResistance(battle, self.ref.host, self.definition);
            const next = canDecay(resistance) ? nextDecay(battle, resistance) : null;

            // Expiry consumes a charge only if resistance still qualifies.
            // Natural decay never emits the attack interruption or PALSYING.
            const consumed = next === null ? used : used + 1;

            return consumed === parameters.paralysisStacks
                ? effects.remove(battle, ref(self))
                : effects.setState(battle, ref(self), { used: consumed, decayAt: next });
        },
        onInstall(battle, self) {
            const reference = ref(self);

            const hookId = `@effect/${self.id}/paralysis`;

            return update(
                battle,
                self.ref.host,
                compose(
                    setHook(acquired, {
                        id: hookId,
                        priority: 0,
                        invoke(current, acquisition) {
                            const active = reference.get(current);

                            return {
                                state:
                                    active?.lifecycle === "ACTIVE"
                                        ? startDecay(
                                              current,
                                              active,
                                              acquisition === "ORDINARY_START",
                                          )
                                        : current,
                                value: undefined,
                            };
                        },
                    }),
                    setHook(beforeRelease, {
                        id: hookId,
                        priority: 0,
                        accepts(current) {
                            const active = reference.get(current);

                            return (
                                active?.lifecycle === "ACTIVE" &&
                                active.state.used < parameters.paralysisStacks
                            );
                        },
                        invoke(current) {
                            const active = reference.get(current)!;
                            const used = active.state.used + 1;
                            current = effects.setState(current, reference, {
                                ...active.state,
                                used,
                            });

                            if (used === parameters.paralysisStacks) {
                                current = effects.remove(current, reference);
                            }

                            const recoveryTicks = TICKS_PER_SECOND / 2;
                            const host = self.ref.host.get(current);
                            if (host?.lifecycle === "ACTIVE") {
                                current = effects.install(current, self.ref.host, palsying, {
                                    source: null,
                                    scopes: [],
                                    expiration: {
                                        type: "DEADLINE",
                                        tick: current.tick + recoveryTicks,
                                    },
                                    resistable: false,
                                    enabled: true,
                                }).state;
                            }

                            return { state: current, value: { type: "INTERRUPT", recoveryTicks } };
                        },
                    }),
                ),
            );
        },
        onEnd: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    removeHook(beforeRelease, `@effect/${self.id}/paralysis`),
                    removeHook(acquired, `@effect/${self.id}/paralysis`),
                ),
            ),
    };

    return burst.create<burst.State>({
        id: "elemental/neural-paralysis/burst",
        durationTicks: parameters.durationTicks,
        initialize: () => ({ type: Type.NEURAL }),
        onInstall(battle, self) {
            const reference = ref(self);
            const host = self.ref.host.get(battle)!;
            if (hasAction(host)) {
                const existing = effects
                    .forHost(battle, units.ref(host))
                    .map((effect) => effects.get(battle, ref(effect), paralysis))
                    .find((effect) => effect !== undefined && effect.lifecycle !== "ENDING");
                battle =
                    existing === undefined
                        ? effects.install(battle, units.ref(host), paralysis, {
                              source: null,
                              scopes: [],
                              expiration: { type: "INFINITE" },
                              resistable: false,
                              enabled: true,
                          }).state
                        : effects.setState(battle, ref(existing), {
                              ...existing.state,
                              used: 0,
                          });
            }

            const current = burst.availableHost(battle, reference);

            if (current !== undefined) {
                battle = hurt(battle, current, "ELEMENTAL", parameters.damage, "NORMAL", false);
            }

            return battle;
        },
    });
}
