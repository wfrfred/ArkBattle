import { update } from "../../unit/operations.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../tick.js";
import * as effects from "../../effect/index.js";
import { ref } from "../../effect/effect.js";
import { wins } from "../../effect/query.js";
import type { Unit } from "../../unit/unit.js";
import type { Ref } from "../../common/ref.js";
import type { Definition as EffectDefinition } from "../../effect/definition.js";
import { controlRestrictions, interruptForEffect } from "./restrictions.js";
import type { Restriction } from "../../restriction.js";
import { hasAction } from "../../unit/capability/action/capability.js";
import { hasVitality } from "../../unit/capability/vitality/capability.js";
import { isAlive } from "../../unit/capability/vitality/query.js";
import { chance } from "../../battle/rng.js";
import {
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "../../common/assert.js";
import type {
    Action as ActionInstance,
    Execution,
    ExecutionRef,
    Context as CombatContext,
    Definition as ActionDefinition,
} from "../../unit/capability/action/index.js";
import { cancel } from "../../unit/capability/action/operations.js";
import { combatStarted, releaseAttempt, released } from "../../unit/capability/action/release.js";
import { setHook, removeHook } from "../../unit/hook.js";
import { acquired, remainingResistance, resolveResistance, type Resistance } from "./resistance.js";
import { compose, optional } from "../../unit/change.js";
import type { State as BattleState } from "../../battle/state.js";
import { dispatch, key, type Hook, type Key } from "../../hook.js";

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

export type ParalysisHook = Hook<Ref<Unit>, void>;

export const palsyingStarted = key<ParalysisHook, Unit>("palsying.started");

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
                    other.definition.id === palsying.id &&
                    isEffectiveEffect(battle, other),
            );
        battle = update(
            battle,
            host,
            controlRestrictions(`@effect/${self.id}/palsying`, true, palsyingRestriction),
        );

        const current = ref(self).get(battle);
        if (first && current !== undefined && isEffectiveEffect(battle, current)) {
            battle = notify(battle, host, palsyingStarted);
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

export const paralysisOverflow = key<ParalysisHook, Unit>("paralysis.overflow");

export const paralysisTriggered = key<ParalysisHook, Unit>("paralysis.triggered");

function alive(battle: BattleState, host: Ref<Unit>): boolean {
    const unit = host.get(battle);

    return unit?.lifecycle === "ACTIVE" && (!hasVitality(unit) || isAlive(unit));
}

function notify(
    battle: BattleState,
    host: Ref<Unit>,
    event: Key<ParalysisHook, Unit>,
): BattleState {
    return dispatch(battle, host, undefined, {
        candidates: (state) => host.get(state)?.hooks.get(event) ?? [],
        find: (state, id) => host.get(state)?.hooks.find(event, id),
        stop: (state) => !alive(state, host),
    }).state;
}

interface ParalysisState {
    readonly triggering: boolean;
    readonly decayAt: number | null;
}

type ParalysisEffect = effects.StackEffect<ParalysisState, Unit>;

const MAX_STACKS = 3;
const LIMIT = "elemental/neural/paralysis/limit";
const RETENTION = "elemental/neural/paralysis/retention";

const initial: effects.Initial = {
    source: null,
    scopes: [],
    expiration: { type: "INFINITE" },
    resistable: false,
    durable: false,
    enabled: true,
};

function findParalysis(battle: BattleState, host: Ref<Unit>): ParalysisEffect | undefined {
    return effects
        .forHost(battle, host)
        .find(
            (self): self is ParalysisEffect =>
                self.definition === paralysis && self.lifecycle !== "ENDING",
        );
}

export function paralysisStacks(battle: BattleState, host: Ref<Unit>): number {
    return findParalysis(battle, host)?.stackCount ?? 0;
}

export function isParalyzed(battle: BattleState, host: Ref<Unit>): boolean {
    const self = findParalysis(battle, host);

    return (
        self !== undefined &&
        isEffectiveEffect(battle, self) &&
        !hasImmunity(battle, host, paralysisImmunity)
    );
}

export interface ParalysisLimitState {
    readonly limit: number;
}

export type ParalysisLimitEffect = effects.Effect<ParalysisLimitState, Unit>;

export type ParalysisLimitDefinition = EffectDefinition<ParalysisLimitState, Unit>;

export function paralysisLimit(limit: number): ParalysisLimitDefinition {
    assertPositiveSafeInteger(limit, "paralysis stack limit");

    if (limit > MAX_STACKS) {
        throw new RangeError("paralysis stack limit must be at most 3");
    }

    return {
        id: LIMIT,
        group: null,
        initialize: () => ({ limit }),
        onEnable(battle, self) {
            const active = findParalysis(battle, self.ref.host);

            return active === undefined ? battle : enforceLimit(battle, active);
        },
    };
}

function enforceLimit(battle: BattleState, self: ParalysisEffect): BattleState {
    const host = self.ref.host;
    let limit = MAX_STACKS;

    for (const provider of effects
        .forHost(battle, host)
        .filter((effect): effect is ParalysisLimitEffect => effect.definition.id === LIMIT)) {
        if (isEffectiveEffect(battle, provider)) {
            limit = Math.min(limit, provider.state.limit);
        }
    }

    const excess = self.stackCount - limit;
    if (excess <= 0) {
        return battle;
    }

    // Commit the cap before callbacks can add more stacks or remove a provider.
    battle = effects.decreaseStack(battle, ref(self), excess);

    for (let i = 0; i < excess; i++) {
        battle = notify(battle, host, paralysisOverflow);
    }

    return battle;
}

export type ParalysisRetentionDefinition = EffectDefinition<object, Unit>;

export function paralysisRetention(probability: number): ParalysisRetentionDefinition {
    assertNonnegativeNumber(probability, "paralysis retention probability");

    if (probability > 1) {
        throw new RangeError("paralysis retention probability must be at most 1");
    }

    return {
        id: RETENTION,
        group: { id: RETENTION, type: "DEFAULT", priority: probability },
        initialize: () => ({}),
    };
}

function consume(battle: BattleState, self: ParalysisEffect): BattleState {
    const provider = effects
        .forHost(battle, self.ref.host)
        .find(
            (effect) =>
                effect.definition.id === RETENTION &&
                isEffectiveEffect(battle, effect) &&
                wins(battle, effect),
        );
    const group = provider?.definition.group;
    if (group?.type === "DEFAULT") {
        const retained = chance(battle, group.priority);
        battle = retained.state;

        if (retained.value) {
            return battle;
        }
    }

    return effects.decreaseStack(battle, ref(self), 1);
}

export function triggerParalysis(battle: BattleState, host: Ref<Unit>): BattleState {
    const self = findParalysis(battle, host);

    return self !== undefined && isEffectiveEffect(battle, self)
        ? trigger(battle, self, null)
        : battle;
}

function trigger(
    battle: BattleState,
    self: ParalysisEffect,
    reject: ExecutionRef | null,
): BattleState {
    const host = self.ref.host;
    const reference = ref(self);
    // A nested release is still rejected, but must not trigger the same stack recursively.
    if (!self.state.triggering) {
        battle = effects.setState(battle, reference, { ...self.state, triggering: true });
    }
    if (reject !== null) {
        battle = cancel(battle, reject, "PALSY");
    }
    if (self.state.triggering) {
        return battle;
    }

    if (reference.get(battle)?.lifecycle === "ACTIVE" && alive(battle, host)) {
        // Defer control until after the roll: interrupting the windup can run arbitrary onEnd logic.
        const tremor = effects.install(battle, host, palsying, {
            ...initial,
            enabled: false,
            expiration: { type: "DEADLINE", tick: battle.tick + TICKS_PER_SECOND / 2 },
        });
        battle = tremor.state;

        const current = reference.get(battle);
        if (current !== undefined && current.lifecycle !== "ENDING") {
            battle = consume(battle, current);
        }
        if (tremor.value !== null) {
            battle = effects.setEnabled(battle, tremor.value, true);
        }
        if (alive(battle, host) && isPalsying(battle, host)) {
            battle = notify(battle, host, paralysisTriggered);
        }
    }

    const remaining = reference.get(battle);

    return remaining === undefined || remaining.lifecycle === "ENDING"
        ? battle
        : effects.setState(battle, reference, { ...remaining.state, triggering: false });
}

// The windup belongs to this execution. The stack present at expiry may be a new one.
const windup: EffectDefinition<object, Execution> = {
    id: "elemental/neural/paralysis/windup",
    group: { type: "UNIQUE", id: "elemental/neural/paralysis/windup" },
    initialize: () => ({}),
    onInstall(battle, self) {
        const execution = self.ref.host;

        return update(
            battle,
            execution.host,
            setHook(released, {
                id: `@effect/${self.id}/windup`,
                priority: 0,
                accepts: (_current, context) => context.execution === execution,
                invoke: (current) => ({
                    state: effects.remove(current, ref(self)),
                    value: undefined,
                }),
            }),
        );
    },
    onTick(battle, self) {
        if (self.expiration.type !== "DEADLINE" || battle.tick < self.expiration.tick) {
            return battle;
        }

        const execution = self.ref.host;
        battle = effects.remove(battle, ref(self), "EXPIRED");

        return execution.get(battle)?.lifecycle === "ACTIVE"
            ? triggerParalysis(battle, execution.host)
            : battle;
    },
    onEnd: (battle, self) =>
        update(battle, self.ref.host.host, removeHook(released, `@effect/${self.id}/windup`)),
};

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

function register(battle: BattleState, self: ParalysisEffect): BattleState {
    const reference = ref(self);
    const id = `@effect/${self.id}/paralysis`;

    function accepts(current: BattleState, { source, execution }: CombatContext): boolean {
        const active = reference.get(current);
        const action = source.get(current)?.action.actions.getByExecution(execution);

        return (
            action !== undefined &&
            !isParalysisExemptAction(action.definition) &&
            active !== undefined &&
            isEffectiveEffect(current, active) &&
            !hasImmunity(current, source, paralysisImmunity)
        );
    }

    const watchResistance = setHook(acquired, {
        id,
        priority: 0,
        invoke(current, acquisition) {
            const active = reference.get(current);
            if (active?.lifecycle === "ACTIVE") {
                current = startDecay(current, active, acquisition === "ORDINARY_START");
            }

            return { state: current, value: undefined };
        },
    });
    const arm = setHook(combatStarted, {
        id,
        priority: 0,
        accepts,
        invoke(current, { execution }) {
            const tick = execution.get(current)!.startedAtTick + 2 * TICKS_PER_SECOND;
            const timer = effects.install(current, execution, windup, {
                ...initial,
                expiration: { type: "DEADLINE", tick },
            });

            return { state: timer.state, value: undefined };
        },
    });
    const intercept = setHook(releaseAttempt, {
        id,
        priority: 0,
        accepts,
        invoke: (current, { execution }) => ({
            state: trigger(current, reference.get(current)!, execution),
            value: undefined,
        }),
    });

    return update(
        battle,
        self.ref.host,
        compose(watchResistance, optional(hasAction, compose(arm, intercept))),
    );
}

const paralysis: effects.StackDefinition<ParalysisState, Unit> = {
    id: paralysisMechanism.id,
    group: {
        type: "STACK",
        merge: (current) => current + 1,
        id: paralysisMechanism.id,
        // The standard limit must see rejected layers, including additions at full capacity.
        maxCount: null,
        maxEffectiveCount: null,
        refreshAtMax: false,
        expirationPolicy: "END",
    },
    initialize: () => ({ triggering: false, decayAt: null }),
    onInstall: register,
    onEnable: (battle, self) => startDecay(battle, self, false),
    onStackChange: (battle, self, previous) =>
        self.stackCount > previous ? enforceLimit(battle, self) : battle,
    onTick(battle, self) {
        if (self.state.decayAt === null || battle.tick < self.state.decayAt) {
            return battle;
        }

        const resistance = resolveResistance(battle, self.ref.host, self.definition);
        const decayAt = canDecay(resistance) ? nextDecay(battle, resistance) : null;
        battle = effects.setState(battle, ref(self), { ...self.state, decayAt });

        return decayAt === null ? battle : effects.decreaseStack(battle, ref(self), 1);
    },
    onEnd(battle, self) {
        const id = `@effect/${self.id}/paralysis`;

        return update(
            battle,
            self.ref.host,
            compose(
                removeHook(acquired, id),
                optional(
                    hasAction,
                    compose(removeHook(combatStarted, id), removeHook(releaseAttempt, id)),
                ),
            ),
        );
    },
};

export function applyParalysis(battle: BattleState, host: Ref<Unit>, count: number): BattleState {
    assertNonnegativeSafeInteger(count, "paralysis stacks");

    for (let i = 0; i < count && alive(battle, host); i++) {
        battle = effects.install(battle, host, paralysis, { ...initial, stackCount: 1 }).state;
    }

    return battle;
}
