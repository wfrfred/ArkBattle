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
    readonly releaseTicks: number;
    readonly minScale: number;
    readonly maxScale: number | null;
}

export type Timing = FixedTiming | AttackSpeedTiming;

export interface Sample {
    readonly definition: Timing;
    readonly durationTicks: number;
    readonly beginUntilTick: number | null;
    readonly releaseAtTick: number | null;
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
    validateTriggers(
        [{ type: "RELEASE", offsetTicks: definition.releaseTicks }],
        definition.durationTicks,
    );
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
        const releaseAtTick = schedule(
            [{ type: "RELEASE", offsetTicks: definition.windupTicks }],
            1,
            tick,
            tick + definition.windupTicks + definition.recoveryTicks,
        )[0].atTick;

        return {
            definition,
            durationTicks: definition.windupTicks + definition.recoveryTicks,
            beginUntilTick: null,
            releaseAtTick,
            finishAtTick: releaseAtTick + definition.recoveryTicks,
        };
    }

    const factor = scale(definition, periodTicks);
    const durationTicks = (definition.beginTicks + definition.durationTicks) * factor;
    const beginUntilTick =
        definition.beginTicks === 0 ? null : tick + wait(definition.beginTicks * factor);

    return {
        definition,
        durationTicks,
        beginUntilTick,
        releaseAtTick:
            beginUntilTick === null
                ? schedule(
                      [{ type: "RELEASE", offsetTicks: definition.releaseTicks }],
                      factor,
                      tick,
                      tick + wait(durationTicks),
                  )[0].atTick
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
        releaseAtTick: schedule(
            [{ type: "RELEASE", offsetTicks: current.definition.releaseTicks }],
            scale(current.definition, periodTicks),
            tick,
            startedAtTick + wait(current.durationTicks),
        )[0].atTick,
    };
}

export function release(current: Sample, startedAtTick: number, tick: number): Sample {
    return current.definition.type === "FIXED"
        ? current
        : {
              ...current,
              finishAtTick:
                  tick + wait(Math.max(0, current.durationTicks - (tick - startedAtTick))),
          };
}

export function fromFrames(value: unknown): AttackSpeedTiming {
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
        releaseTicks: releaseFrame * ticksPerFrame,
        minScale: Math.max(0, minScale),
        maxScale: maxScale < 0 ? null : maxScale,
    };
}
