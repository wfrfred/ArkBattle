import { isDue } from "../../../common/timer.js";

export interface State {
    readonly periodTicks: number;
    readonly readyAtTick: number;
    readonly deltaRate?: number;
    readonly pausedTicks?: number;
}

export function initialize(periodTicks: number, tick: number, deltaRate?: number): State {
    return deltaRate === undefined
        ? { periodTicks, readyAtTick: tick }
        : { periodTicks, readyAtTick: tick, deltaRate };
}

export function remaining(state: State, tick: number): number {
    const ticks = state.pausedTicks ?? (state.readyAtTick - tick) * (state.deltaRate ?? 1);

    return isDue(ticks) ? 0 : ticks;
}

function delta(periodTicks: number, deltaRate: number, tick: number, ticks: number): State {
    if (isDue(ticks)) {
        return initialize(periodTicks, tick, deltaRate);
    }

    return deltaRate === 0
        ? { periodTicks, deltaRate, readyAtTick: Infinity, pausedTicks: ticks }
        : { periodTicks, deltaRate, readyAtTick: tick + ticks / deltaRate };
}

export function changeRate(state: State, deltaRate: number, tick: number): State {
    if (deltaRate === state.deltaRate) {
        return state;
    }

    return state.readyAtTick <= tick
        ? initialize(state.periodTicks, state.readyAtTick, deltaRate)
        : delta(state.periodTicks, deltaRate, tick, remaining(state, tick));
}

export function transfer(state: State, next: State, tick: number): State {
    const { periodTicks, deltaRate } = state;
    if (deltaRate === undefined && next.deltaRate === undefined) {
        return next;
    }
    if (deltaRate !== undefined && next.deltaRate !== undefined) {
        return changeRate({ ...next, periodTicks }, deltaRate, tick);
    }

    // Crossing clock types transfers only this wait, never the source's period.
    const readyAtTick = next.pausedTicks === undefined ? next.readyAtTick : tick + next.pausedTicks;

    return deltaRate === 0 && readyAtTick > tick
        ? delta(periodTicks, deltaRate, tick, readyAtTick - tick)
        : initialize(periodTicks, readyAtTick, deltaRate);
}

export function reset(state: State, tick: number): State {
    if (state.deltaRate !== undefined) {
        return delta(state.periodTicks, state.deltaRate, tick, state.periodTicks);
    }

    const readyAtTick = tick + state.periodTicks;

    return readyAtTick === state.readyAtTick ? state : { ...state, readyAtTick };
}

export function clear(state: State, tick: number): State {
    return state.readyAtTick === tick
        ? state
        : initialize(state.periodTicks, tick, state.deltaRate);
}

export function resizeKeepingProgress(state: State, periodTicks: number, tick: number): State {
    if (periodTicks === state.periodTicks) {
        return state;
    }

    const fraction = Math.min(1, remaining(state, tick) / state.periodTicks);
    const readyAtTick = tick + periodTicks * fraction;

    return { periodTicks, readyAtTick };
}
