import { assertNonnegativeNumber, assertPositiveNumber } from "./assert.js";

export interface PeriodicTimer {
    readonly interval: number;
    readonly remaining: number;
}

export interface Advancement {
    readonly timer: PeriodicTimer;
    readonly triggered: boolean;
}

export function isDue(remaining: number): boolean {
    return remaining <= 1e-8;
}

export function periodic(interval: number, initial = interval): PeriodicTimer {
    assertPositiveNumber(interval, "timer interval");
    assertNonnegativeNumber(initial, "timer initial wait");

    return { interval, remaining: initial };
}

export function advance(timer: PeriodicTimer, rate: number): Advancement {
    assertNonnegativeNumber(rate, "timer rate");
    const { interval } = timer;
    const remaining = timer.remaining - rate;
    const triggered = isDue(remaining);

    return {
        timer: { interval, remaining: triggered ? remaining + interval : remaining },
        triggered,
    };
}
