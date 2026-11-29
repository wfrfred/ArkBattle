import { step, type Command, type State as BattleState } from "@arkbattle/core/battle/index.js";
import { canDeploy } from "@arkbattle/core/battle/deployment/deck/card/index.js";
import { canRetreat } from "@arkbattle/core/unit/capability/deployable/index.js";
import { TICKS_PER_SECOND } from "@arkbattle/core/tick.js";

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
 * Emits every stepped tick so callers never drop intermediate BattleState.events
 * at higher playback speeds, and bumps timelineRevision on any non-linear jump.
 */
export class BattleRunner {
    private history: BattleState[];
    private cursor: number;
    private pendingCommands: Command[] = [];
    private accumulatorSeconds = 0;
    private paused = false;
    private speed: PlaybackSpeed = 1;
    private timeScale = 1;
    private revision = 0;

    constructor(initialState: BattleState) {
        this.history = [initialState];
        this.cursor = 0;
    }

    reset(initialState: BattleState): void {
        this.history = [initialState];
        this.cursor = 0;
        this.pendingCommands = [];
        this.accumulatorSeconds = 0;
        this.revision += 1;
    }

    timelineRevision(): number {
        return this.revision;
    }

    currentState(): BattleState {
        return this.history[this.cursor]!;
    }

    previousState(): BattleState {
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
        if (paused) {
            this.accumulatorSeconds = 0;
        }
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

    enqueue(command: Command): boolean {
        const current = this.currentState();
        if (
            command.type === "DEPLOY_UNIT" &&
            !canDeploy(current, {
                card: command.ref,
                tilePosition: command.tilePosition,
                direction: command.direction,
                quote: null,
                restrictions: [],
            })
        ) {
            return false;
        }
        if (command.type === "RETREAT_UNIT" && !canRetreat(current, command.ref)) {
            return false;
        }

        this.pendingCommands.push(command);

        return true;
    }

    stepOnce(): BattleState {
        const next = this.advanceSingleTick();
        this.accumulatorSeconds = 0;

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
        this.pendingCommands = [];

        return this.currentState();
    }

    advanceRealTime(deltaSeconds: number): AdvanceBatch {
        if (this.paused) {
            return { stepped: [], alpha: 1 };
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
        }

        const alpha = Math.min(1, Math.max(0, this.accumulatorSeconds / TICK_DURATION_SECONDS));

        return { stepped, alpha };
    }

    private advanceSingleTick(): BattleState {
        if (this.cursor < this.history.length - 1 && this.pendingCommands.length === 0) {
            this.cursor += 1;

            return this.currentState();
        }

        if (this.cursor < this.history.length - 1) {
            this.history = this.history.slice(0, this.cursor + 1);
        }

        const commands = this.pendingCommands;
        this.pendingCommands = [];

        const next = step(this.currentState(), commands);
        this.history.push(next);
        if (this.history.length > MAX_HISTORY_TICKS) {
            this.history.shift();
        }

        this.cursor = this.history.length - 1;

        return next;
    }
}
