import type { Ref } from "../../../core/common/ref.js";
import { Vec2 } from "../../../core/common/vector.js";
import {
    appendEvents,
    emitEvent,
    type State as BattleState,
    type Result,
} from "../../../core/battle/index.js";
import * as units from "../../../core/unit/index.js";
import type { Unit } from "../../../core/unit/index.js";

import {
    ref,
    resolveAttackPeriod,
    dispatchBeforeRelease,
    dispatchReleased,
    type ActionCapability,
    type Execution,
    type ActionCallback,
    type ExecutionCallback,
    type Definition as ActionDefinition,
    type Period,
} from "../../../core/unit/capability/action/index.js";
import * as actions from "../../../core/unit/capability/action/index.js";
import * as timing from "./timing.js";
import type { Timing, Sample as TimingSample } from "./timing.js";
import { attackStarted } from "./event.js";
import type { ApplyWay } from "../../../core/battle/resource/damage.js";
import { hasFacing, fromVector, turn } from "../../../core/unit/capability/facing/index.js";

export type OutputCallback<P extends object, E extends object, H extends object> = (
    ...args: [...Parameters<ExecutionCallback<P, E, H>>, segmentIndex: number]
) => BattleState;

export interface Definition<
    P extends object = object,
    E extends object = object,
    H extends object = object,
> {
    readonly id: string;
    readonly tags: ActionDefinition["tags"];
    readonly period: Period;
    readonly applyWay: ApplyWay;
    readonly timing: Timing | ActionCallback<P, State<E>, H, Timing>;
    readonly select: (
        battle: BattleState,
        source: Ref<Unit & ActionCapability & H>,
    ) => Result<readonly Ref<Unit>[]>;
    readonly output: OutputCallback<P, State<E>, H>;
    readonly onStart?: ExecutionCallback<P, State<E>, H>;
    readonly onRelease?: ExecutionCallback<P, State<E>, H>;
    readonly afterOutput?: ExecutionCallback<P, State<E>, H>;
    readonly onEnd?: ActionDefinition<P, State<E>, H>["onEnd"];
}

export type StatefulDefinition<
    P extends object,
    E extends object,
    H extends object = object,
> = Definition<P, E, H> & {
    readonly initialize: (battle: BattleState) => Result<P>;
    readonly prepare: ActionCallback<P, State<E>, H, Result<E>>;
};

/** Per-round targets, timing and private state, before the execution is registered. */
export interface Prepared<E extends object> {
    readonly targets: readonly Ref<Unit>[];
    readonly timing: Timing;
    readonly data: E;
}

export type PreparedDefinition<P extends object, E extends object, H extends object> = Omit<
    StatefulDefinition<P, E, H>,
    "select" | "timing" | "prepare"
> & {
    readonly prepare: ActionCallback<P, State<E>, H, Result<Prepared<E> | null>>;
};

export interface TimedState<S extends object = object> {
    readonly timing: TimingSample;
    readonly nextTrigger: number;
    readonly previousReadyAtTick: number;
    readonly cooldownAdjusted: boolean;
    readonly data: S;
}

export interface State<S extends object = object> extends TimedState<S> {
    readonly targets: readonly [Ref<Unit>, ...Ref<Unit>[]];
}

type TimedDefinition<P extends object, S extends TimedState, H extends object> = Omit<
    ActionDefinition<P, S, H>,
    "onTick" | "onEnd"
> & {
    readonly onEnd?: ActionDefinition<P, S, H>["onEnd"];
    readonly onStart?: ExecutionCallback<P, S, H>;
    readonly onRelease?: ExecutionCallback<P, S, H>;
    readonly output: OutputCallback<P, S, H>;
    readonly afterOutput?: ExecutionCallback<P, S, H>;
};

export type TargetlessPreparedDefinition<
    P extends object,
    E extends object,
    H extends object,
> = Omit<TimedDefinition<P, TimedState<E>, H>, "prepare"> & {
    readonly prepare: ActionCallback<
        P,
        TimedState<E>,
        H,
        Result<Omit<Prepared<E>, "targets"> | null>
    >;
};

export type Attack<
    P extends object = object,
    E extends object = object,
    H extends object = object,
> = ActionDefinition<P, State<E>, H>;

function isSourceActive(battle: BattleState, source: Ref<Unit>): boolean {
    const current = source.get(battle);

    return current?.lifecycle === "ACTIVE";
}

export function faceTarget<E extends object>(
    battle: BattleState,
    host: Ref<Unit>,
    self: Execution<State<E>>,
): BattleState {
    const unit = host.get(battle);
    const target = self.state.targets[0].get(battle);
    if (
        unit === undefined ||
        !hasFacing(unit) ||
        target === undefined ||
        Vec2.distanceSquared(unit.position, target.position) <= 0.04
    ) {
        return battle;
    }

    const direction = fromVector(Vec2.sub(target.position, unit.position));

    return direction === null ? battle : turn(battle, units.ref(unit), direction);
}

export function resetAttack(
    battle: BattleState,
    host: Ref<Unit & ActionCapability>,
    attack: string | Pick<ActionDefinition, "id">,
): BattleState {
    battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");
    const current = host.get(battle);

    if (current?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const id = typeof attack === "string" ? attack : attack.id;

    return actions.clearCooldown(battle, ref(current.action.actions.get(id)!));
}

export function create<H extends object = object>(
    definition: Definition<object, object, H>,
): Attack<object, object, H> {
    return createWithState<object, object, H>({
        ...definition,
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare: (battle) => ({ state: battle, value: {} }),
    });
}

export function createWithState<P extends object, E extends object, H extends object = object>(
    definition: StatefulDefinition<P, E, H>,
): Attack<P, E, H> {
    if (typeof definition.timing !== "function") {
        timing.validate(definition.timing);
    }

    return createAttack<P, E, H>({
        ...definition,
        prepare(battle, host, self) {
            const selected = definition.select(battle, host);
            battle = selected.state;
            const [target, ...others] = selected.value;
            if (host.get(battle) === undefined || target === undefined) {
                return { state: battle, value: null };
            }

            const initialized = definition.prepare(battle, host, self);
            const current = ref(self).get(initialized.state);
            const unit = host.get(initialized.state);
            if (current === undefined || unit === undefined) {
                return { state: initialized.state, value: null };
            }

            const input =
                typeof definition.timing === "function"
                    ? definition.timing(initialized.state, host, current)
                    : definition.timing;
            if (typeof definition.timing === "function") {
                timing.validate(input);
            }

            return {
                state: initialized.state,
                value: initialState(
                    initialized.state,
                    unit,
                    current,
                    [target, ...others],
                    input,
                    initialized.value,
                ),
            };
        },
    });
}

export function createPrepared<P extends object, E extends object, H extends object>(
    definition: PreparedDefinition<P, E, H>,
): Attack<P, E, H> {
    return createAttack<P, E, H>({
        ...definition,
        prepare(battle, host, self) {
            const prepared = definition.prepare(battle, host, self);
            if (prepared.value === null) {
                return { state: prepared.state, value: null };
            }

            const current = ref(self).get(prepared.state);
            const unit = host.get(prepared.state);
            const {
                targets: [target, ...others],
                timing: input,
                data,
            } = prepared.value;
            if (current === undefined || unit === undefined || target === undefined) {
                return { state: prepared.state, value: null };
            }

            timing.validate(input);

            return {
                state: prepared.state,
                value: initialState(
                    prepared.state,
                    unit,
                    current,
                    [target, ...others],
                    input,
                    data,
                ),
            };
        },
    });
}

/** A timed attack release that does not lock or require any target at its start. */
export function createTargetlessPrepared<P extends object, E extends object, H extends object>(
    definition: TargetlessPreparedDefinition<P, E, H>,
): ActionDefinition<P, TimedState<E>, H> {
    return createTimedAttack<P, TimedState<E>, H>({
        ...definition,
        prepare(battle, host, self) {
            const prepared = definition.prepare(battle, host, self);
            const current = ref(self).get(prepared.state);
            const unit = host.get(prepared.state);
            if (prepared.value === null || current === undefined || unit === undefined) {
                return { state: prepared.state, value: null };
            }

            const { timing: input, data } = prepared.value;
            timing.validate(input);

            return {
                state: prepared.state,
                value: initialTimingState(prepared.state, unit, current, input, data),
            };
        },
    });
}

function initialState<E extends object>(
    battle: BattleState,
    unit: Unit & ActionCapability,
    action: actions.Action,
    targets: State<E>["targets"],
    input: Timing,
    data: E,
): State<E> {
    return { targets, ...initialTimingState(battle, unit, action, input, data) };
}

function initialTimingState<E extends object>(
    battle: BattleState,
    unit: Unit & ActionCapability,
    action: actions.Action,
    input: Timing,
    data: E,
): TimedState<E> {
    return {
        timing: timing.sample(input, resolveAttackPeriod(unit), battle.tick),
        nextTrigger: 0,
        previousReadyAtTick: action.cooldown.readyAtTick,
        cooldownAdjusted: false,
        data,
    };
}

function createAttack<P extends object, E extends object, H extends object>(
    definition: Omit<PreparedDefinition<P, E, H>, "prepare"> & Pick<Attack<P, E, H>, "prepare">,
): Attack<P, E, H> {
    return createTimedAttack<P, State<E>, H>({
        ...definition,
        onStart(battle, host, self, action) {
            battle = emitEvent(battle, attackStarted, {
                sourceUnitId: host.id,
                targetUnitId: self.state.targets[0].id,
            });

            return definition.onStart?.(battle, host, self, action) ?? battle;
        },
    });
}

function release<P extends object, S extends TimedState, H extends object>(
    battle: BattleState,
    host: Ref<Unit & ActionCapability & H>,
    identity: Ref<Execution<S>>,
    action: Ref<actions.Action<P, S>>,
    definition: TimedDefinition<P, S, H>,
    segmentIndex: number,
): BattleState {
    const permission = dispatchBeforeRelease(battle, identity);
    battle = permission.state;
    const current = identity.get(battle);
    if (current?.lifecycle !== "ACTIVE") {
        return battle;
    }
    if (!isSourceActive(battle, host)) {
        return actions.cancel(battle, identity, "SOURCE_ABSENT");
    }
    if (permission.value.type === "INTERRUPT") {
        const recoveryTicks = permission.value.recoveryTicks;
        const { cooldown } = action.get(battle)!;
        battle = actions.setCooldown(battle, action, {
            ...cooldown,
            readyAtTick: Math.max(cooldown.readyAtTick, battle.tick + recoveryTicks),
        });

        return actions.cancel(battle, identity, "INTERRUPTED");
    }

    if (definition.onRelease !== undefined) {
        battle = definition.onRelease(battle, host, current, action);
        const released = identity.get(battle);
        if (released?.lifecycle !== "ACTIVE") {
            return battle;
        }
        if (!isSourceActive(battle, host)) {
            return actions.cancel(battle, identity, "SOURCE_ABSENT");
        }
    }

    battle = appendEvents(battle, [
        {
            type: "ACTION_RELEASED",
            sourceUnitId: host.id,
            tick: battle.tick,
        },
    ]);

    battle = dispatchReleased(battle, identity);

    const output = identity.get(battle);
    if (output?.lifecycle !== "ACTIVE") {
        return battle;
    }
    if (!isSourceActive(battle, host)) {
        return actions.cancel(battle, identity, "SOURCE_ABSENT");
    }

    battle = definition.output(battle, host, output, action, segmentIndex);

    const completed = identity.get(battle);
    if (completed?.lifecycle !== "ACTIVE") {
        return battle;
    }

    if (definition.afterOutput !== undefined) {
        battle = definition.afterOutput(battle, host, completed, action);
    }

    return battle;
}

function createTimedAttack<P extends object, S extends TimedState, H extends object>(
    definition: TimedDefinition<P, S, H>,
): ActionDefinition<P, S, H> {
    const attack: ActionDefinition<P, S, H> = {
        id: definition.id,
        tags: definition.tags,
        applyWay: definition.applyWay,
        period: definition.period,
        initialize: definition.initialize,
        prepare: definition.prepare,
        onTick(battle, host, self, action) {
            const identity = ref(self);

            if (!self.state.cooldownAdjusted) {
                const overdue = self.startedAtTick - self.state.previousReadyAtTick;
                if (overdue >= 0 && overdue < 1) {
                    const { cooldown } = action.get(battle)!;
                    battle = actions.setCooldown(battle, action, {
                        ...cooldown,
                        readyAtTick: self.state.previousReadyAtTick + cooldown.periodTicks,
                    });
                }

                battle = actions.setExecutionState(battle, identity, {
                    ...self.state,
                    cooldownAdjusted: true,
                });
                self = identity.get(battle)!;

                battle = definition.onStart?.(battle, host, self, action) ?? battle;

                const current = identity.get(battle);
                if (current?.lifecycle !== "ACTIVE") {
                    return battle;
                }
                if (!isSourceActive(battle, host)) {
                    return actions.cancel(battle, identity, "SOURCE_ABSENT");
                }

                self = current;
            }

            const beginUntilTick = self.state.timing.beginUntilTick;
            if (beginUntilTick !== null && battle.tick >= beginUntilTick) {
                const unit = host.get(battle);
                if (unit === undefined) {
                    return battle;
                }

                const progressed = timing.advance(
                    self.state.timing,
                    resolveAttackPeriod(unit),
                    self.startedAtTick,
                    battle.tick,
                );
                if (progressed !== self.state.timing) {
                    battle = actions.setExecutionState(battle, identity, {
                        ...self.state,
                        timing: progressed,
                    });
                }
            }

            for (;;) {
                const current = identity.get(battle);
                if (current?.lifecycle !== "ACTIVE") {
                    return battle;
                }
                if (!isSourceActive(battle, host)) {
                    return actions.cancel(battle, identity, "SOURCE_ABSENT");
                }

                const { timing: sample, nextTrigger } = current.state;
                const schedule = sample.schedule;
                if (schedule === null) {
                    return battle;
                }

                const trigger = schedule[nextTrigger];
                if (trigger === undefined) {
                    const { finishAtTick } = sample;

                    return finishAtTick !== null && battle.tick >= finishAtTick
                        ? actions.finish(battle, identity)
                        : battle;
                }
                if (battle.tick < trigger.atTick) {
                    return battle;
                }

                battle = actions.setExecutionState(battle, identity, {
                    ...current.state,
                    nextTrigger: nextTrigger + 1,
                    timing:
                        nextTrigger + 1 === schedule.length
                            ? timing.enterRecovery(sample, current.startedAtTick, battle.tick)
                            : sample,
                });

                battle =
                    trigger.type === "RELEASE"
                        ? release(battle, host, identity, action, definition, nextTrigger)
                        : definition.output(
                              battle,
                              host,
                              identity.get(battle)!,
                              action,
                              nextTrigger,
                          );
            }
        },
        ...(definition.onEnd === undefined ? {} : { onEnd: definition.onEnd }),
    };

    return attack;
}
