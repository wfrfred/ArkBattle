import {
    assertFiniteNumber,
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
    assertPositiveNumber,
} from "../../../core/common/assert.js";
import { roundToEven } from "../../../core/common/math.js";
import { TICKS_PER_SECOND } from "../../../core/tick.js";
import { record } from "../../../data/json.js";

export type TriggerType = "RELEASE" | "OUTPUT";

export interface Trigger<T extends TriggerType> {
    readonly type: T;
    readonly offsetTicks: number;
}

export type Triggers =
    | readonly [Trigger<"RELEASE">, ...Trigger<"RELEASE">[]]
    | readonly [Trigger<"RELEASE">, Trigger<"OUTPUT">, ...Trigger<"OUTPUT">[]];

export interface ScheduledTrigger {
    readonly type: TriggerType;
    readonly atTick: number;
}

export type Schedule = readonly [ScheduledTrigger, ...ScheduledTrigger[]];

export interface FixedTiming {
    readonly type: "FIXED";
    readonly windupTicks: number;
    readonly recoveryTicks: number;
}

export interface AttackSpeedTiming {
    readonly type: "ATTACK_SPEED";
    readonly beginTicks: number;
    readonly durationTicks: number;
    readonly triggers: Triggers;
    readonly minScale: number;
    readonly maxScale: number | null;
}

export type SingleAttackSpeedTiming = Omit<AttackSpeedTiming, "triggers"> & {
    readonly triggers: readonly [Trigger<"RELEASE">];
};

export type SingleTiming = FixedTiming | SingleAttackSpeedTiming;

export type Timing = FixedTiming | AttackSpeedTiming;

export interface Sample {
    readonly definition: Timing;
    readonly budgetTicks: number;
    readonly beginUntilTick: number | null;
    readonly schedule: Schedule | null;
    readonly finishAtTick: number | null;
}

export function validateTriggers(
    triggers: readonly Trigger<TriggerType>[],
    durationTicks: number,
): asserts triggers is Triggers {
    assertNonnegativeNumber(durationTicks, "attack duration");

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

    let previousOffsetTicks = 0;

    for (const { offsetTicks } of triggers) {
        assertNonnegativeNumber(offsetTicks, "attack trigger offset");

        if (offsetTicks < previousOffsetTicks) {
            throw new RangeError("attack trigger offsets must be ordered");
        }
        if (offsetTicks > durationTicks) {
            throw new RangeError("attack trigger exceeds its duration");
        }

        previousOffsetTicks = offsetTicks;
    }
}

export function schedule(
    triggers: Triggers,
    factor: number,
    loopAtTick: number,
    deadline: number,
): Schedule {
    const [first, ...rest] = triggers;
    const scheduled = ({ type, offsetTicks }: Trigger<TriggerType>): ScheduledTrigger => ({
        type,
        atTick: Math.min(loopAtTick + offsetTicks * factor, deadline),
    });

    return [scheduled(first), ...rest.map(scheduled)];
}

export function validate(definition: Timing): void {
    if (definition.type === "FIXED") {
        assertNonnegativeSafeInteger(definition.windupTicks, "attack windup");
        assertNonnegativeSafeInteger(definition.recoveryTicks, "attack recovery");

        return;
    }

    assertNonnegativeNumber(definition.beginTicks, "attack beginning length");
    assertPositiveNumber(definition.durationTicks, "attack duration");
    validateTriggers(definition.triggers, definition.durationTicks);
    assertNonnegativeNumber(definition.minScale, "attack minimum scale");

    if (definition.maxScale !== null) {
        assertNonnegativeNumber(definition.maxScale, "attack maximum scale");
    }
}

function scale(definition: AttackSpeedTiming, periodTicks: number): number {
    const factor = Math.max(
        definition.minScale,
        periodTicks / (definition.beginTicks + definition.durationTicks),
    );

    return definition.maxScale === null ? factor : Math.min(factor, definition.maxScale);
}

function wait(ticks: number): number {
    return Math.max(1, roundToEven(ticks));
}

export function sample(definition: Timing, periodTicks: number, tick: number): Sample {
    if (definition.type === "FIXED") {
        const atTick = tick + definition.windupTicks;

        return {
            definition,
            budgetTicks: definition.windupTicks + definition.recoveryTicks,
            beginUntilTick: null,
            schedule: [{ type: "RELEASE", atTick }],
            finishAtTick: atTick + definition.recoveryTicks,
        };
    }

    const factor = scale(definition, periodTicks);
    const budgetTicks = (definition.beginTicks + definition.durationTicks) * factor;
    const beginUntilTick =
        definition.beginTicks === 0 ? null : tick + wait(definition.beginTicks * factor);

    return {
        definition,
        budgetTicks,
        beginUntilTick,
        schedule:
            beginUntilTick === null
                ? schedule(definition.triggers, factor, tick, tick + wait(budgetTicks))
                : null,
        finishAtTick: null,
    };
}

export function advance(
    current: Sample,
    periodTicks: number,
    startedAtTick: number,
    tick: number,
): Sample {
    if (
        current.definition.type === "FIXED" ||
        current.beginUntilTick === null ||
        tick < current.beginUntilTick
    ) {
        return current;
    }

    return {
        ...current,
        beginUntilTick: null,
        schedule: schedule(
            current.definition.triggers,
            scale(current.definition, periodTicks),
            tick,
            startedAtTick + wait(current.budgetTicks),
        ),
    };
}

export function enterRecovery(current: Sample, startedAtTick: number, tick: number): Sample {
    return current.definition.type === "FIXED"
        ? current
        : {
              ...current,
              finishAtTick: tick + wait(Math.max(0, current.budgetTicks - (tick - startedAtTick))),
          };
}

export function fromFrames(value: unknown): SingleAttackSpeedTiming {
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
        type: "ATTACK_SPEED",
        beginTicks: beginFrames * ticksPerFrame,
        durationTicks: durationFrames * ticksPerFrame,
        triggers: [{ type: "RELEASE", offsetTicks: releaseFrame * ticksPerFrame }],
        minScale: Math.max(0, minScale),
        maxScale: maxScale < 0 ? null : maxScale,
    };
}
