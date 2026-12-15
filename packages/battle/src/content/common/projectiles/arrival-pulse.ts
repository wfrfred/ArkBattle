import { nextPeriodicTick } from "../../../core/tick.js";

export interface Window {
    readonly expiresAt: number;
    readonly nextPulseAt: number;
}

export function begin(tick: number, durationTicks: number): Window {
    return { expiresAt: tick + durationTicks, nextPulseAt: tick };
}

export type Progress =
    | { readonly type: "WAIT" }
    | { readonly type: "EXPIRED" }
    | { readonly type: "PULSE"; readonly window: Window };

export function advance(window: Window, tick: number, intervalTicks: number): Progress {
    if (tick >= window.expiresAt) {
        return { type: "EXPIRED" };
    }
    if (tick < window.nextPulseAt) {
        return { type: "WAIT" };
    }

    return {
        type: "PULSE",
        window: {
            ...window,
            nextPulseAt: nextPeriodicTick(window.nextPulseAt, tick, intervalTicks),
        },
    };
}
