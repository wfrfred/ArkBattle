import { step, type Command, type State as BattleState } from "arkbattle/core/battle/index.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";

export type PlaybackSpeed = 0.5 | 1 | 2;

export interface AdvanceBatch {
    /** Every tick state produced during this real-time step, in chronological order. */
    readonly stepped: readonly BattleState[];
    /** Normalized sub-tick progress [0, 1] for display-rate interpolation. */
    readonly alpha: number;
}

const MAX_HISTORY_TICKS = 3600;
const MAX_CATCHUP_TICKS = 6;
const TICK_DURATION_SECONDS = 1 / TICKS_PER_SECOND;

/**
 * Deterministic 30 Hz runner over ArkBattle's immutable BattleState.
 *
 * Command / history contract:
 * - `enqueue(command)` records player intent for the next simulated tick without
 *   pre-judging tick-boundary DP/SP recovery or Core restrictions.
 * - From a scrubbed historical cursor (`cursor < history.length - 1`), replay the
 *   recorded next state when no new commands are queued. Any new command intent
 *   truncates future history and increments `timelineRevision`; Core settles the
 *   commands once from the current state, even if all are rejected.
 */
export class BattleRunner {
    private history: BattleState[];
    private cursor: number;
    private pendingCommands: Command[] = [];
    private accumulatorSeconds = 0;
    private settledAtCurrent = true;
    private paused = false;
    private speed: PlaybackSpeed = 1;
    private timeScale = 1;
    private revision = 0;

    constructor(
        initialState: BattleState,
        private readonly commandsForTick?: (current: BattleState) => readonly Command[],
    ) {
        this.history = [initialState];
        this.cursor = 0;
    }

    reset(initialState: BattleState): void {
        this.history = [initialState];
        this.cursor = 0;
        this.pendingCommands = [];
        this.accumulatorSeconds = 0;
        this.settledAtCurrent = true;
        this.revision += 1;
    }

    timelineRevision(): number {
        return this.revision;
    }

    currentState(): BattleState {
        return this.history[this.cursor]!;
    }

    previousState(): BattleState {
        if (this.settledAtCurrent) {
            return this.currentState();
        }

        return this.history[Math.max(0, this.cursor - 1)]!;
    }

    historyLength(): number {
        return this.history.length;
    }

    cursorIndex(): number {
        return this.cursor;
    }

    isPaused(): boolean {
        return this.paused;
    }

    setPaused(paused: boolean): void {
        this.paused = paused;
    }

    togglePaused(): boolean {
        this.setPaused(!this.paused);

        return this.paused;
    }

    playbackSpeed(): PlaybackSpeed {
        return this.speed;
    }

    setSpeed(speed: PlaybackSpeed): void {
        this.speed = speed;
    }

    setTimeScale(scale: number): void {
        this.timeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
    }

    /**
     * Queue a command to be settled by Core on the next tick.
     * Core decides eligibility; queued intent forks history when stepping from the past.
     */
    enqueue(command: Command): void {
        this.pendingCommands.push(command);
    }

    stepOnce(): BattleState {
        const next = this.advanceSingleTick();
        this.accumulatorSeconds = 0;
        this.settledAtCurrent = true;

        return next;
    }

    seek(index: number): BattleState {
        const clamped = Math.max(0, Math.min(this.history.length - 1, Math.trunc(index)));
        if (clamped !== this.cursor) {
            this.cursor = clamped;
            this.revision += 1;
        }

        this.paused = true;
        this.accumulatorSeconds = 0;
        this.settledAtCurrent = true;
        this.pendingCommands = [];

        return this.currentState();
    }

    advanceRealTime(deltaSeconds: number): AdvanceBatch {
        if (this.paused) {
            const alpha = this.settledAtCurrent
                ? 1
                : Math.min(1, Math.max(0, this.accumulatorSeconds / TICK_DURATION_SECONDS));

            return { stepped: [], alpha };
        }

        const clampedDelta = Math.min(0.1, Math.max(0, deltaSeconds));
        this.accumulatorSeconds += clampedDelta * this.speed * this.timeScale;

        const stepped: BattleState[] = [];

        while (
            this.accumulatorSeconds >= TICK_DURATION_SECONDS &&
            stepped.length < MAX_CATCHUP_TICKS
        ) {
            this.accumulatorSeconds -= TICK_DURATION_SECONDS;
            stepped.push(this.advanceSingleTick());
            this.settledAtCurrent = false;
        }

        const alpha = this.settledAtCurrent
            ? 1
            : Math.min(1, Math.max(0, this.accumulatorSeconds / TICK_DURATION_SECONDS));

        return { stepped, alpha };
    }

    private advanceSingleTick(): BattleState {
        const current = this.currentState();
        const commands = this.pendingCommands;
        this.pendingCommands = [];

        if (this.cursor < this.history.length - 1) {
            if (commands.length === 0) {
                this.cursor += 1;

                return this.currentState();
            }

            this.history = this.history.slice(0, this.cursor + 1);
            this.revision += 1;
        }

        const generated = this.commandsForTick?.(current);
        const next = step(current, generated?.length ? [...commands, ...generated] : commands);
        this.history.push(next);
        if (this.history.length > MAX_HISTORY_TICKS) {
            this.history.shift();
        }
        this.cursor = this.history.length - 1;

        return next;
    }
}
