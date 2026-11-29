import { step, type Command, type State as BattleState } from "arkbattle/core/battle/index.js";
import { all as allCards } from "arkbattle/core/battle/deployment/deck/card/index.js";
import { all as allEffects } from "arkbattle/core/effect/index.js";
import { all as allProjectiles } from "arkbattle/core/projectile/index.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import { all as allUnits } from "arkbattle/core/unit/index.js";
import { hasSkill } from "arkbattle/core/unit/capability/skill/index.js";
import { hasVitality } from "arkbattle/core/unit/capability/vitality/index.js";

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

function sameValue(left: unknown, right: unknown, depth = 0): boolean {
    if (Object.is(left, right)) {
        return true;
    }
    if (
        depth > 16 ||
        left === null ||
        right === null ||
        typeof left !== "object" ||
        typeof right !== "object"
    ) {
        return false;
    }

    if (Array.isArray(left) || Array.isArray(right)) {
        if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
            return false;
        }
        for (let i = 0; i < left.length; i++) {
            if (!sameValue(left[i], right[i], depth + 1)) {
                return false;
            }
        }
        return true;
    }

    if (left instanceof Map || right instanceof Map) {
        if (!(left instanceof Map) || !(right instanceof Map) || left.size !== right.size) {
            return false;
        }
        for (const [key, value] of left.entries()) {
            if (!right.has(key) || !sameValue(value, right.get(key), depth + 1)) {
                return false;
            }
        }
        return true;
    }

    if (left instanceof Set || right instanceof Set) {
        if (!(left instanceof Set) || !(right instanceof Set) || left.size !== right.size) {
            return false;
        }
        for (const value of left.values()) {
            if (!right.has(value)) {
                return false;
            }
        }
        return true;
    }

    const leftProto: unknown = Object.getPrototypeOf(left);
    const rightProto: unknown = Object.getPrototypeOf(right);
    if (leftProto !== rightProto) {
        return false;
    }
    if (leftProto !== Object.prototype && leftProto !== null) {
        return false;
    }

    const leftRecord = left as Record<string, unknown>;
    const rightRecord = right as Record<string, unknown>;
    const leftKeys = Object.keys(leftRecord);
    const rightKeys = Object.keys(rightRecord);
    if (leftKeys.length !== rightKeys.length) {
        return false;
    }
    for (const key of leftKeys) {
        if (
            !Object.prototype.hasOwnProperty.call(rightRecord, key) ||
            !sameValue(leftRecord[key], rightRecord[key], depth + 1)
        ) {
            return false;
        }
    }

    return true;
}

function sameEvents(left: BattleState["events"], right: BattleState["events"]): boolean {
    if (left === right) {
        return true;
    }
    if (left.length !== right.length) {
        return false;
    }

    for (let i = 0; i < left.length; i++) {
        if (!sameValue(left[i], right[i])) {
            return false;
        }
    }

    return true;
}

function sameSimulationOutcome(baseline: BattleState, candidate: BattleState): boolean {
    if (baseline === candidate) {
        return true;
    }
    if (
        baseline.execution.rngState !== candidate.execution.rngState ||
        baseline.execution.nextUnitId !== candidate.execution.nextUnitId ||
        baseline.execution.nextEffectId !== candidate.execution.nextEffectId ||
        baseline.execution.nextProjectileId !== candidate.execution.nextProjectileId ||
        baseline.deployment.dp.balance !== candidate.deployment.dp.balance ||
        baseline.lifePoints.balance !== candidate.lifePoints.balance ||
        baseline.lifePoints.temporary !== candidate.lifePoints.temporary ||
        baseline.statistics.killed !== candidate.statistics.killed ||
        baseline.statistics.finished !== candidate.statistics.finished ||
        !sameEvents(baseline.events, candidate.events)
    ) {
        return false;
    }

    const baseCards = [...allCards(baseline)];
    const candCards = [...allCards(candidate)];
    if (baseCards.length !== candCards.length) {
        return false;
    }
    for (let i = 0; i < baseCards.length; i++) {
        const a = baseCards[i]!;
        const b = candCards[i]!;
        if (
            a.unitDefinition !== b.unitDefinition ||
            a.supply.stock !== b.supply.stock ||
            a.supply.cooldown !== b.supply.cooldown
        ) {
            return false;
        }
    }

    const baseUnits = [...allUnits(baseline)];
    const candUnits = [...allUnits(candidate)];
    if (baseUnits.length !== candUnits.length) {
        return false;
    }
    for (let i = 0; i < baseUnits.length; i++) {
        const a = baseUnits[i]!;
        const b = candUnits[i]!;
        if (
            a.ref.id !== b.ref.id ||
            a.lifecycle !== b.lifecycle ||
            a.position[0] !== b.position[0] ||
            a.position[1] !== b.position[1]
        ) {
            return false;
        }
        if (hasVitality(a) && hasVitality(b)) {
            if (
                a.vitality.health.hp !== b.vitality.health.hp ||
                a.vitality.health.minusHp !== b.vitality.health.minusHp
            ) {
                return false;
            }
        }
        if (hasSkill(a) && hasSkill(b)) {
            if (
                a.skill.sp?.value !== b.skill.sp?.value ||
                a.skill.activated !== b.skill.activated ||
                a.skill.activation?.startedAtTick !== b.skill.activation?.startedAtTick ||
                a.skill.activation?.lifecycle !== b.skill.activation?.lifecycle ||
                !sameValue(a.skill.activation?.state, b.skill.activation?.state) ||
                !sameValue(a.skill.state, b.skill.state)
            ) {
                return false;
            }
        }
    }

    const baseEffects = [...allEffects(baseline)];
    const candEffects = [...allEffects(candidate)];
    if (baseEffects.length !== candEffects.length) {
        return false;
    }
    for (let i = 0; i < baseEffects.length; i++) {
        const a = baseEffects[i]!;
        const b = candEffects[i]!;
        if (a.id !== b.id || a.lifecycle !== b.lifecycle || !sameValue(a.state, b.state)) {
            return false;
        }
    }

    const baseProjectiles = [...allProjectiles(baseline)];
    const candProjectiles = [...allProjectiles(candidate)];
    if (baseProjectiles.length !== candProjectiles.length) {
        return false;
    }
    for (let i = 0; i < baseProjectiles.length; i++) {
        const a = baseProjectiles[i]!;
        const b = candProjectiles[i]!;
        if (a.id !== b.id || a.lifecycle !== b.lifecycle) {
            return false;
        }
    }

    return true;
}

/**
 * Deterministic 30 Hz runner over ArkBattle's immutable BattleState.
 *
 * Command / history contract:
 * - `enqueue(command)` records player intent for the next simulated tick without
 *   pre-judging tick-boundary DP/SP recovery or Core restrictions.
 * - When stepping from a scrubbed historical cursor (`cursor < history.length - 1`),
 *   Core's pure `step(current, commands)` is compared against `step(current, [])`.
 *   Future history is truncated and `timelineRevision` incremented ONLY if the
 *   commands actually alter simulation outcome; ineffective commands preserve the
 *   existing recorded timeline.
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

    constructor(initialState: BattleState) {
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
     * Actual eligibility and timeline branching are decided by Core's `step()`.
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

            const baseline = step(current, []);
            const candidate = step(current, commands);
            if (sameSimulationOutcome(baseline, candidate)) {
                // Commands had no effect on this tick; preserve recorded future history.
                this.cursor += 1;

                return this.currentState();
            }

            // Commands genuinely forked the timeline: truncate future and bump revision.
            this.history = this.history.slice(0, this.cursor + 1);
            this.history.push(candidate);
            if (this.history.length > MAX_HISTORY_TICKS) {
                this.history.shift();
            }
            this.cursor = this.history.length - 1;
            this.revision += 1;

            return candidate;
        }

        const next = step(current, commands);
        this.history.push(next);
        if (this.history.length > MAX_HISTORY_TICKS) {
            this.history.shift();
        }
        this.cursor = this.history.length - 1;

        return next;
    }
}
