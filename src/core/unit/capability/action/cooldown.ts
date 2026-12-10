import { replaceIn } from "../../../common/object.js";

export interface PeriodState {
    readonly mode: "PERIOD";
    readonly periodTicks: number;
    readonly readyAtTick: number;
}

export interface DeltaState {
    readonly mode: "DELTA";
    readonly periodTicks: number;
    readonly remainingTicks: number;
}

export type State = PeriodState | DeltaState;

export function initialize(periodTicks: number, tick: number): PeriodState {
    return { mode: "PERIOD", periodTicks, readyAtTick: tick };
}

export function remaining(state: State, tick: number): number {
    return state.mode === "PERIOD" ? Math.max(0, state.readyAtTick - tick) : state.remainingTicks;
}

export function reset(state: State, tick: number): State {
    return state.mode === "PERIOD"
        ? replaceIn(state, ["readyAtTick"], tick + state.periodTicks)
        : replaceIn(state, ["remainingTicks"], state.periodTicks);
}

export function clear(state: State, tick: number): State {
    return state.mode === "PERIOD"
        ? replaceIn(state, ["readyAtTick"], tick)
        : replaceIn(state, ["remainingTicks"], 0);
}

export function advance(state: DeltaState, timeRate: number): DeltaState {
    return replaceIn(state, ["remainingTicks"], Math.max(0, state.remainingTicks - timeRate));
}

export function resizeKeepingProgress(
    state: PeriodState,
    periodTicks: number,
    tick: number,
): PeriodState {
    if (periodTicks === state.periodTicks) {
        return state;
    }

    const left = remaining(state, tick);
    const fraction = left === 0 ? 0 : Math.min(1, left / state.periodTicks);
    const readyAtTick = tick + periodTicks * fraction;

    return { mode: "PERIOD", periodTicks, readyAtTick };
}
