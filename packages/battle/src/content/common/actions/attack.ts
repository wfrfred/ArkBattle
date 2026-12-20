import {
    assertFiniteNumber,
    assertNonnegativeNumber,
    assertPositiveNumber,
} from "../../../core/common/assert.js";
import type { Ref } from "../../../core/common/ref.js";
import { Vec2 } from "../../../core/common/vector.js";
import {
    emitContentEvent,
    type State as BattleState,
    type Result,
} from "../../../core/battle/index.js";
import * as units from "../../../core/unit/index.js";
import type { Unit } from "../../../core/unit/index.js";
import type { AttackHit } from "../../../core/battle/resource/damage.js";
import { TICKS_PER_SECOND } from "../../../core/tick.js";
import {
    ref,
    resolveAttackPeriod,
    dispatchCombatStarted,
    dispatchBeforeRelease,
    dispatchReleaseAttempt,
    dispatchReleased,
    type ActionCapability,
    type Execution,
    type ActionCallback,
    type ExecutionCallback,
    type Definition as ActionDefinition,
} from "../../../core/unit/capability/action/index.js";
import * as actions from "../../../core/unit/capability/action/index.js";
import type { Vitality } from "../../../core/unit/capability/vitality/index.js";
import { hasFacing, fromVector, turn } from "../../../core/unit/capability/facing/index.js";
import {
    hasOffense,
    sampleHit,
    type HitRateType,
} from "../../../core/unit/capability/offense/index.js";
import { record } from "../../../data/json.js";
import * as timeline from "./timeline.js";
import * as timed from "./timed.js";
import type { ActionHeader, ActionSlot } from "./timed.js";
import { currentMode } from "../mode.js";
import { attackStarted } from "./event.js";

export type AttackTriggerType = "RELEASE" | "OUTPUT";

export type AttackTriggers =
    | readonly [timeline.Trigger<"RELEASE">, ...timeline.Trigger<"RELEASE">[]]
    | readonly [
          timeline.Trigger<"RELEASE">,
          timeline.Trigger<"OUTPUT">,
          ...timeline.Trigger<"OUTPUT">[],
      ];

export type AttackTiming = timeline.Timing<AttackTriggerType> & {
    readonly triggers: AttackTriggers;
};

export type ScaledAttackTiming = timeline.ScaledTiming<AttackTriggerType> & {
    readonly triggers: AttackTriggers;
};

export type SingleAttackTiming = AttackTiming & {
    readonly triggers: readonly [timeline.Trigger<"RELEASE">];
};

export type SingleScaledAttackTiming = ScaledAttackTiming & {
    readonly triggers: readonly [timeline.Trigger<"RELEASE">];
};

export function validateTriggers(
    triggers: readonly timeline.Trigger<string>[],
): asserts triggers is AttackTriggers {
    if (triggers[0]?.type !== "RELEASE") {
        throw new RangeError("attack triggers must begin with RELEASE");
    }

    const tail = triggers.slice(1);

    if (
        !tail.every(({ type }) => type === "RELEASE") &&
        !tail.every(({ type }) => type === "OUTPUT")
    ) {
        throw new RangeError(
            "attack triggers must not mix RELEASE and OUTPUT after the first RELEASE",
        );
    }
}

export function validateTiming(definition: AttackTiming): void {
    validateTriggers(definition.triggers);
    timeline.validate(definition);
}

export function fromFrames(value: unknown): SingleScaledAttackTiming {
    const source = record(value, "attack timing");
    const framesPerSecond = source.framesPerSecond;
    const beginFrames = source.beginFrames;
    const durationFrames = source.durationFrames;
    const releaseFrame = source.releaseFrame;
    const authoredSpeed = source.authoredSpeed;
    const minScale = source.minScale;
    const maxScale = source.maxScale;

    assertPositiveNumber(framesPerSecond, "attack timing frames per second");
    assertNonnegativeNumber(beginFrames, "attack begin frames");
    assertPositiveNumber(durationFrames, "attack duration frames");
    assertNonnegativeNumber(releaseFrame, "attack release frame");
    assertPositiveNumber(authoredSpeed, "attack authored speed");
    assertFiniteNumber(minScale, "attack minimum scale");
    assertFiniteNumber(maxScale, "attack maximum scale");

    const ticksPerFrame = TICKS_PER_SECOND / framesPerSecond / authoredSpeed;

    return {
        type: "SCALED",
        beginTicks: beginFrames * ticksPerFrame,
        durationTicks: durationFrames * ticksPerFrame,
        triggers: [{ type: "RELEASE", offsetTicks: releaseFrame * ticksPerFrame }],
        minScale: Math.max(0, minScale),
        maxScale: maxScale < 0 ? null : maxScale,
    };
}

export type HitType = HitRateType | null;

export interface ReleaseRound<E extends object> {
    readonly previousReadyAtTick: number;
    readonly data: E;
    readonly hitType: HitType;
    readonly attackHit: AttackHit | undefined;
}

export function roundHit(round: ReleaseRound<object>): AttackHit {
    if (round.attackHit === undefined) {
        throw new Error("attack hit has not been sampled");
    }

    return round.attackHit;
}

export function currentRoundHit(
    battle: BattleState,
    action: Ref<actions.Action<object, ReleaseState>>,
): AttackHit | null {
    const execution = action.get(battle)?.execution;

    return execution?.lifecycle === "ACTIVE" ? (execution.state.round.attackHit ?? null) : null;
}

export interface AttackRound<
    E extends object,
    T extends Unit = Unit & Vitality,
> extends ReleaseRound<E> {
    readonly targets: readonly [Ref<T>, ...Ref<T>[]];
    readonly variant?: string;
}

export type ReleaseState<E extends object = object> = timed.State<
    ReleaseRound<E>,
    AttackTriggerType
>;

export type State<E extends object = object, T extends Unit = Unit & Vitality> = timed.State<
    AttackRound<E, T>,
    AttackTriggerType
>;

export interface ReleasePrepared<E extends object> {
    readonly timing: AttackTiming;
    readonly data: E;
    readonly hitType: HitType;
}

export interface Prepared<
    E extends object,
    T extends Unit = Unit & Vitality,
> extends ReleasePrepared<E> {
    readonly variant?: string;
    readonly targets: readonly Ref<T>[];
}

export type OutputCallback<P extends object, S extends object, H extends object> = (
    ...args: [...Parameters<ExecutionCallback<P, S, H>>, segmentIndex: number]
) => BattleState;

export interface ReleaseCallbacks<P extends object, S extends object, H extends object> {
    readonly output: OutputCallback<P, S, H>;
    readonly onStart?: ExecutionCallback<P, S, H>;
    readonly onRelease?: ExecutionCallback<P, S, H>;
    readonly afterOutput?: ExecutionCallback<P, S, H>;
    readonly canFinish?: ExecutionCallback<P, S, H, boolean>;
    readonly onEnd?: ActionDefinition<P, S, H>["onEnd"];
}

export interface ReleaseAttackDefinition<P extends object, E extends object, H extends object>
    extends ActionSlot<P>, ReleaseCallbacks<P, ReleaseState<E>, H> {
    readonly prepare: ActionCallback<P, ReleaseState<E>, H, Result<ReleasePrepared<E> | null>>;
}

export interface PreparedAttackDefinition<
    P extends object,
    E extends object,
    H extends object,
    T extends Unit = Unit & Vitality,
>
    extends ActionSlot<P>, ReleaseCallbacks<P, State<E, T>, H> {
    readonly prepare: ActionCallback<P, State<E, T>, H, Result<Prepared<E, T> | null>>;
}

export interface AttackDefinition<H extends object, T extends Unit = Unit & Vitality>
    extends ActionHeader, ReleaseCallbacks<object, State<object, T>, H> {
    readonly hitType: HitType;
    readonly timing: AttackTiming | ActionCallback<object, State<object, T>, H, AttackTiming>;
    readonly select: (
        battle: BattleState,
        source: Ref<Unit & ActionCapability & H>,
    ) => Result<readonly Ref<T>[]>;
}

export type Attack<
    P extends object = object,
    E extends object = object,
    H extends object = object,
    T extends Unit = Unit & Vitality,
> = ActionDefinition<P, State<E, T>, H>;

function isSourceActive(battle: BattleState, source: Ref<Unit>): boolean {
    const current = source.get(battle);

    return current?.lifecycle === "ACTIVE";
}

export function faceTarget<E extends object, T extends Unit>(
    battle: BattleState,
    host: Ref<Unit>,
    self: Execution<State<E, T>>,
): BattleState {
    const unit = host.get(battle);
    const target = self.state.round.targets[0].get(battle);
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

export function createRelease<P extends object, E extends object, H extends object>(
    definition: ReleaseAttackDefinition<P, E, H>,
): ActionDefinition<P, ReleaseState<E>, H> {
    return createReleaseProgram<P, ReleaseRound<E>, H, ReleasePrepared<E>>(
        definition,
        ({ data, hitType }, previousReadyAtTick) => ({
            previousReadyAtTick,
            data,
            hitType,
            attackHit: undefined,
        }),
    );
}

const targetedAttack = Symbol("targeted attack");

export function currentAttack(
    unit: Unit & ActionCapability,
): Execution<State<object, Unit>> | undefined {
    let current: Execution<State<object, Unit>> | undefined;

    for (const { definition, execution } of unit.action.actions.values()) {
        if (
            execution?.lifecycle === "ACTIVE" &&
            targetedAttack in definition &&
            (!current || execution.id > current.id)
        ) {
            current = execution as Execution<State<object, Unit>>;
        }
    }

    return current;
}

export function createPrepared<
    P extends object,
    E extends object,
    H extends object,
    T extends Unit = Unit & Vitality,
>(definition: PreparedAttackDefinition<P, E, H, T>): Attack<P, E, H, T> {
    const program = createReleaseProgram<P, AttackRound<E, T>, H, Prepared<E, T>>(
        {
            ...definition,
            onStart(battle, host, self, action) {
                const { beginUntilTick, timeFactor } = self.state.clock.timing;
                battle = emitContentEvent(battle, attackStarted, {
                    execution: ref(self),
                    actionId: definition.id,
                    mode: currentMode(battle, host.get(battle)!),
                    variant: self.state.round.variant ?? null,
                    target: self.state.round.targets[0],
                    normalAttack: definition.normalAttack,
                    beginUntilTick,
                    timeFactor,
                });

                return definition.onStart?.(battle, host, self, action) ?? battle;
            },
        },
        ({ data, hitType, variant, targets: [target, ...others] }, previousReadyAtTick) =>
            target === undefined
                ? null
                : {
                      previousReadyAtTick,
                      data,
                      hitType,
                      attackHit: undefined,
                      targets: [target, ...others],
                      ...(variant !== undefined && { variant }),
                  },
    );
    const attack = { ...program, [targetedAttack]: true };

    return attack;
}

export function create<H extends object = object, T extends Unit = Unit & Vitality>(
    definition: AttackDefinition<H, T>,
): Attack<object, object, H, T> {
    if (typeof definition.timing !== "function") {
        validateTiming(definition.timing);
    }

    return createPrepared<object, object, H, T>({
        ...definition,
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host, self) {
            const selected = definition.select(battle, host);
            battle = selected.state;
            const current = ref(self).get(battle);
            if (
                host.get(battle) === undefined ||
                current === undefined ||
                selected.value.length === 0
            ) {
                return { state: battle, value: null };
            }

            const input =
                typeof definition.timing === "function"
                    ? definition.timing(battle, host, current)
                    : definition.timing;

            return {
                state: battle,
                value: {
                    timing: input,
                    targets: selected.value,
                    data: {},
                    hitType: definition.hitType,
                },
            };
        },
    });
}

type ProgramState<R extends ReleaseRound<object>> = timed.State<R, AttackTriggerType>;

type ReleaseProgramDefinition<
    P extends object,
    R extends ReleaseRound<object>,
    H extends object,
    Q extends ReleasePrepared<object>,
> = ActionSlot<P> &
    ReleaseCallbacks<P, ProgramState<R>, H> & {
        readonly prepare: ActionCallback<P, ProgramState<R>, H, Result<Q | null>>;
    };

function createReleaseProgram<
    P extends object,
    R extends ReleaseRound<object>,
    H extends object,
    Q extends ReleasePrepared<object>,
>(
    definition: ReleaseProgramDefinition<P, R, H, Q>,
    prepareRound: (prepared: Q, previousReadyAtTick: number) => R | null,
): ActionDefinition<P, ProgramState<R>, H> {
    const { period } = definition;
    const worldPeriod = period.type !== "TIME_RATE" || period.mode === "PERIOD";
    const program = timed.create<P, R, H, AttackTriggerType>({
        id: definition.id,
        normalAttack: definition.normalAttack,
        applyWay: definition.applyWay,
        period,
        initialize: definition.initialize,
        scalePeriod: (_battle, unit) => resolveAttackPeriod(unit),
        prepare(battle, host, self) {
            const prepared = definition.prepare(battle, host, self);
            battle = prepared.state;
            const current = ref(self).get(battle);
            if (
                prepared.value === null ||
                current === undefined ||
                host.get(battle) === undefined
            ) {
                return { state: battle, value: null };
            }

            const round = prepareRound(prepared.value, current.cooldown.readyAtTick);
            if (round === null) {
                return { state: battle, value: null };
            }

            validateTriggers(prepared.value.timing.triggers);

            return { state: battle, value: { timing: prepared.value.timing, round } };
        },
        onStart(battle, host, self, action) {
            const { previousReadyAtTick } = self.state.round;
            const overdue = self.startedAtTick - previousReadyAtTick;
            if (worldPeriod && overdue >= 0 && overdue < 1) {
                const { cooldown } = action.get(battle)!;
                battle = actions.setCooldown(battle, action, {
                    ...cooldown,
                    readyAtTick: previousReadyAtTick + cooldown.periodTicks,
                });
            }

            return definition.onStart?.(battle, host, self, action) ?? battle;
        },
        onTrigger(battle, host, self, action, trigger, index) {
            return trigger === "RELEASE"
                ? release(battle, host, ref(self), action, definition, index)
                : definition.output(battle, host, self, action, index);
        },
        ...(definition.canFinish === undefined ? {} : { canFinish: definition.canFinish }),
        ...(definition.onEnd === undefined ? {} : { onEnd: definition.onEnd }),
    });

    return {
        ...program,
        onStart(battle, host, self) {
            const identity = ref(self);
            const current = identity.get(battle);
            const unit = host.get(battle);
            if (current?.lifecycle !== "ACTIVE" || unit?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const { hitType } = current.state.round;
            let attackHit: AttackHit = "HIT";
            if (hitType !== null) {
                if (!hasOffense(unit)) {
                    throw new TypeError("physical and arts attack rounds require Offense");
                }

                const sampled = sampleHit(battle, unit, hitType);
                battle = sampled.state;
                attackHit = sampled.value;
            }

            battle = actions.setExecutionState(battle, identity, {
                ...current.state,
                round: { ...current.state.round, attackHit },
            });

            return dispatchCombatStarted(battle, identity);
        },
    };
}

function release<P extends object, S extends object, H extends object>(
    battle: BattleState,
    host: Ref<Unit & ActionCapability & H>,
    identity: Ref<Execution<S>>,
    action: Ref<actions.Action<P, S>>,
    definition: ReleaseCallbacks<P, S, H>,
    segmentIndex: number,
): BattleState {
    battle = dispatchBeforeRelease(battle, identity);

    if (identity.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }
    if (!isSourceActive(battle, host)) {
        return actions.cancel(battle, identity, "SOURCE_ABSENT");
    }

    battle = dispatchReleaseAttempt(battle, identity);
    const current = identity.get(battle);
    if (current?.lifecycle !== "ACTIVE") {
        return battle;
    }
    if (!isSourceActive(battle, host)) {
        return actions.cancel(battle, identity, "SOURCE_ABSENT");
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

    battle = dispatchReleased(battle, identity, segmentIndex);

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

    if (!isSourceActive(battle, host)) {
        return actions.cancel(battle, identity, "SOURCE_ABSENT");
    }

    if (definition.afterOutput !== undefined) {
        battle = definition.afterOutput(battle, host, completed, action);
    }

    return battle;
}
