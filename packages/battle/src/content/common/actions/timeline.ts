import {
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
    assertPositiveNumber,
} from "../../../core/common/assert.js";
import { roundToEven } from "../../../core/common/math.js";

export interface Trigger<K extends string> {
    readonly type: K;
    readonly offsetTicks: number;
}

export type Triggers<K extends string> = readonly [Trigger<K>, ...Trigger<K>[]];

export interface ScheduledTrigger<K extends string> {
    readonly type: K;
    readonly atTick: number;
}

export type Schedule<K extends string> = readonly [ScheduledTrigger<K>, ...ScheduledTrigger<K>[]];

export interface Timeline<K extends string> {
    readonly durationTicks: number;
    readonly triggers: Triggers<K>;
}

export interface FixedTiming<K extends string> extends Timeline<K> {
    readonly type: "FIXED";
}

export interface ScaledTiming<K extends string> extends Timeline<K> {
    readonly type: "SCALED";
    readonly beginTicks: number;
    readonly minScale: number;
    readonly maxScale: number | null;
}

export type Timing<K extends string> = FixedTiming<K> | ScaledTiming<K>;

export interface Sample<K extends string> {
    readonly definition: Timing<K>;
    readonly timeFactor: number;
    readonly budgetTicks: number;
    readonly beginUntilTick: number | null;
    readonly schedule: Schedule<K> | null;
    readonly finishAtTick: number | null;
}

export function validate<K extends string>(definition: Timing<K>): void {
    const { durationTicks, triggers } = definition;
    if (definition.type === "FIXED") {
        assertNonnegativeSafeInteger(durationTicks, "timeline duration");
    } else {
        assertNonnegativeNumber(definition.beginTicks, "timeline beginning length");
        assertPositiveNumber(durationTicks, "timeline duration");
        assertNonnegativeNumber(definition.minScale, "timeline minimum scale");

        if (definition.maxScale !== null) {
            assertNonnegativeNumber(definition.maxScale, "timeline maximum scale");
        }
    }

    if (triggers.length === 0) {
        throw new RangeError("timeline must have at least one trigger");
    }

    let previousOffsetTicks = 0;

    for (const { offsetTicks } of triggers) {
        if (definition.type === "FIXED") {
            assertNonnegativeSafeInteger(offsetTicks, "timeline trigger offset");
        } else {
            assertNonnegativeNumber(offsetTicks, "timeline trigger offset");
        }

        if (offsetTicks < previousOffsetTicks) {
            throw new RangeError("timeline trigger offsets must be ordered");
        }
        if (offsetTicks > durationTicks) {
            throw new RangeError("timeline trigger exceeds its duration");
        }

        previousOffsetTicks = offsetTicks;
    }
}

export function schedule<K extends string>(
    triggers: Triggers<K>,
    factor: number,
    loopAtTick: number,
    deadline: number,
): Schedule<K> {
    const [first, ...rest] = triggers;
    const scheduled = ({ type, offsetTicks }: Trigger<K>): ScheduledTrigger<K> => ({
        type,
        atTick: Math.min(loopAtTick + offsetTicks * factor, deadline),
    });

    return [scheduled(first), ...rest.map(scheduled)];
}

export function scale<K extends string>(definition: ScaledTiming<K>, periodTicks: number): number {
    const factor = Math.max(
        definition.minScale,
        periodTicks / (definition.beginTicks + definition.durationTicks),
    );

    return definition.maxScale === null ? factor : Math.min(factor, definition.maxScale);
}

function wait(ticks: number): number {
    return Math.max(1, roundToEven(ticks));
}

export function sample<K extends string>(definition: FixedTiming<K>, tick: number): Sample<K>;
export function sample<K extends string>(
    definition: ScaledTiming<K>,
    periodTicks: number,
    tick: number,
): Sample<K>;
export function sample<K extends string>(
    definition: Timing<K>,
    tickOrPeriod: number,
    tick?: number,
): Sample<K> {
    if (definition.type === "FIXED") {
        const finishAtTick = tickOrPeriod + definition.durationTicks;

        return {
            definition,
            timeFactor: 1,
            budgetTicks: definition.durationTicks,
            beginUntilTick: null,
            schedule: schedule(definition.triggers, 1, tickOrPeriod, finishAtTick),
            finishAtTick,
        };
    }

    const startedAtTick = tick!;
    const factor = scale(definition, tickOrPeriod);
    const budgetTicks = (definition.beginTicks + definition.durationTicks) * factor;
    const beginUntilTick =
        definition.beginTicks === 0 ? null : startedAtTick + wait(definition.beginTicks * factor);

    return {
        definition,
        timeFactor: factor,
        budgetTicks,
        beginUntilTick,
        schedule:
            beginUntilTick === null
                ? schedule(
                      definition.triggers,
                      factor,
                      startedAtTick,
                      startedAtTick + wait(budgetTicks),
                  )
                : null,
        finishAtTick: null,
    };
}

export function advance<K extends string>(
    current: Sample<K>,
    periodTicks: number,
    startedAtTick: number,
    tick: number,
): Sample<K> {
    if (
        current.definition.type === "FIXED" ||
        current.beginUntilTick === null ||
        tick < current.beginUntilTick
    ) {
        return current;
    }

    const timeFactor = scale(current.definition, periodTicks);

    return {
        ...current,
        timeFactor,
        beginUntilTick: null,
        schedule: schedule(
            current.definition.triggers,
            timeFactor,
            tick,
            startedAtTick + wait(current.budgetTicks),
        ),
    };
}

export function enterTail<K extends string>(
    current: Sample<K>,
    startedAtTick: number,
    tick: number,
): Sample<K> {
    return current.definition.type === "FIXED"
        ? current
        : {
              ...current,
              finishAtTick: tick + wait(Math.max(0, current.budgetTicks - (tick - startedAtTick))),
          };
}
