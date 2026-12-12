import { update } from "../../unit/operations.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../tick.js";
import * as effects from "../../effect/index.js";
import { ref } from "../../effect/effect.js";
import type { Unit } from "../../unit/unit.js";
import type { Ref } from "../../common/ref.js";
import type { Definition as EffectDefinition } from "../../effect/definition.js";
import { controlRestrictions, interruptForEffect } from "./restrictions.js";
import type { Restriction } from "../../restriction.js";
import type { Action } from "../../unit/capability/action/capability.js";
import type {
    Action as ActionInstance,
    Definition as ActionDefinition,
} from "../../unit/capability/action/index.js";
import { cancel } from "../../unit/capability/action/operations.js";
import { releaseAttempt } from "../../unit/capability/action/release.js";
import { setHook, removeHook } from "../../unit/hook.js";
import { acquired, remainingResistance, resolveResistance, type Resistance } from "./resistance.js";
import { compose } from "../../unit/change.js";
import type { State as BattleState } from "../../battle/state.js";
import { dispatch, key, type Hook } from "../../hook.js";

import {
    immunity,
    anti,
    hasImmunity,
    hasEffectiveEffect,
    isEffectiveEffect,
    type AntiDefinition,
    type ImmunityDefinition,
} from "./rules.js";

export interface ParalysisExemptAction {
    readonly paralysisExempt: true;
}

export function paralysisExemptAction<D extends ActionDefinition<any, any, never>>(
    definition: D,
): D & ParalysisExemptAction {
    return { ...definition, paralysisExempt: true };
}

export function isParalysisExemptAction<D extends ActionInstance["definition"]>(
    definition: D,
): definition is D & ParalysisExemptAction {
    return "paralysisExempt" in definition && definition.paralysisExempt === true;
}

const palsyingRestriction: Restriction<unknown> = { allows: () => false };

export const palsyingStarted = key<Hook<Ref<Unit>, void>, Unit>("palsying.started");

export type PalsyingDefinition = EffectDefinition<object, Unit>;

export const palsying: PalsyingDefinition = {
    id: "elemental/neural/palsying",
    group: null,
    initialize: () => ({}),
    onEnable(battle, self) {
        const host = self.ref.host;
        const first = !effects
            .forHost(battle, host)
            .some(
                (other) =>
                    other.id !== self.id &&
                    other.definition === palsying &&
                    isEffectiveEffect(battle, other),
            );
        battle = update(
            battle,
            host,
            controlRestrictions(`@effect/${self.id}/palsying`, true, palsyingRestriction),
        );

        const current = ref(self).get(battle);
        if (first && current !== undefined && isEffectiveEffect(battle, current)) {
            battle = dispatch(battle, host, undefined, {
                candidates: (state) => host.get(state)?.hooks.get(palsyingStarted) ?? [],
                find: (state, id) => host.get(state)?.hooks.find(palsyingStarted, id),
                stop: (state) => host.get(state)?.lifecycle !== "ACTIVE",
            }).state;
        }

        return interruptForEffect(battle, self);
    },
    onDisable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            controlRestrictions(`@effect/${self.id}/palsying`, false, palsyingRestriction),
        ),
};

export function isPalsying(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, palsying);
}

export const paralysisMechanism = { id: "elemental/neural/paralysis" } as const;

export type ParalysisImmunityDefinition = EffectDefinition<object, Unit>;

export const paralysisImmunity: ParalysisImmunityDefinition = {
    id: "immunity/paralysis",
    group: null,
    initialize: () => ({}),
};

export const paralysisAnti: AntiDefinition = anti("anti/paralysis", [paralysisMechanism.id]);

export const palsyingImmunity: ImmunityDefinition = immunity("immunity/palsying", [palsying.id]);

export const palsyingAnti: AntiDefinition = anti("anti/palsying", [palsying.id]);

export interface ParalysisState {
    readonly used: number;
    readonly decayAt: number | null;
}

export type ParalysisDefinition = EffectDefinition<ParalysisState, Unit & Action>;

export type ParalysisEffect = effects.Effect<ParalysisState, Unit & Action>;

const canDecay = ({ ordinary, abnormal }: Resistance): boolean => ordinary !== null || abnormal > 0;

function nextDecay(battle: BattleState, resistance: Resistance): number {
    const interval = Math.min(10, Math.max(0.03, 10 * remainingResistance(resistance)));

    return battle.tick + secondsToTicks(interval);
}

function startDecay(
    battle: BattleState,
    self: ParalysisEffect,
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

export function createParalysisEffect(paralysisStacks: number): ParalysisDefinition {
    return {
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

            const consumed = next === null ? used : used + 1;

            return consumed === paralysisStacks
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
                    setHook(releaseAttempt, {
                        id: hookId,
                        priority: 0,
                        accepts(current, { source, execution }) {
                            const active = reference.get(current);
                            const action = source
                                .get(current)!
                                .action.actions.getByExecution(execution)!;

                            return (
                                active?.lifecycle === "ACTIVE" &&
                                active.state.used < paralysisStacks &&
                                !hasImmunity(current, self.ref.host, paralysisImmunity) &&
                                !isParalysisExemptAction(action.definition)
                            );
                        },
                        invoke(current, { execution }) {
                            current = cancel(current, execution, "PALSY");
                            const active = reference.get(current);
                            if (active?.lifecycle !== "ACTIVE") {
                                return { state: current, value: undefined };
                            }
                            const used = active.state.used + 1;
                            current = effects.setState(current, reference, {
                                ...active.state,
                                used,
                            });

                            if (used === paralysisStacks) {
                                current = effects.remove(current, reference);
                            }

                            const host = self.ref.host.get(current);
                            if (host?.lifecycle === "ACTIVE") {
                                current = effects.install(current, self.ref.host, palsying, {
                                    source: null,
                                    scopes: [],
                                    expiration: {
                                        type: "DEADLINE",
                                        tick: current.tick + TICKS_PER_SECOND / 2,
                                    },
                                    resistable: false,
                                    durable: false,
                                    enabled: true,
                                }).state;
                            }

                            return { state: current, value: undefined };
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
                    removeHook(releaseAttempt, `@effect/${self.id}/paralysis`),
                    removeHook(acquired, `@effect/${self.id}/paralysis`),
                ),
            ),
    };
}

export function applyParalysis(
    battle: BattleState,
    host: Ref<Unit & Action>,
    paralysis: ParalysisDefinition,
): BattleState {
    if (hasImmunity(battle, host, paralysisImmunity)) {
        return battle;
    }

    const existing = effects
        .forHost(battle, host)
        .map((effect) => effects.get(battle, ref(effect), paralysis))
        .find((effect) => effect !== undefined && effect.lifecycle !== "ENDING");

    if (existing !== undefined) {
        return effects.allowsAdmission(battle, {
            host,
            source: null,
            definition: paralysis,
            resistable: false,
        })
            ? effects.setState(battle, ref(existing), { ...existing.state, used: 0 })
            : battle;
    }

    return effects.install(battle, host, paralysis, {
        source: null,
        scopes: [],
        expiration: { type: "INFINITE" },
        resistable: false,
        durable: false,
        enabled: true,
    }).state;
}
