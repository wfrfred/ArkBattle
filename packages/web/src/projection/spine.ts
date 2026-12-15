import { isContentEvent, type State as BattleState } from "arkbattle/core/battle/index.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import { all as allProjectiles } from "arkbattle/core/projectile/index.js";
import { all as allUnits, ref as unitRef } from "arkbattle/core/unit/index.js";
import { hasAction, resolveAttackPeriod } from "arkbattle/core/unit/capability/action/index.js";
import { isPresent } from "arkbattle/core/unit/capability/presence/index.js";
import { hasSkill } from "arkbattle/core/unit/capability/skill/index.js";
import {
    attackStarted,
    skillStartupStarted,
    skillStartupEnded,
} from "arkbattle/content/common/actions/event.js";
import type { SpineCue, SpineFrame, SpineUnitFrame } from "../spine/frame.js";
import { projectileKeyForId, unitKeyForId } from "./battle.js";

export type SpineSkillSlotResolver = (definitionId: string, skillId: string) => number | null;

/** Only the optional Spine presentation consumes these additional unit facts. */
export function projectSpineUnits(
    previous: BattleState,
    current: BattleState,
    resolveSkillSlot: SpineSkillSlotResolver = () => null,
): readonly SpineUnitFrame[] {
    const result: SpineUnitFrame[] = [];
    for (const unit of allUnits(current)) {
        if (unit.lifecycle !== "ACTIVE") {
            continue;
        }
        const before = unitRef(unit).get(previous);
        const skillId = hasSkill(unit) ? unit.skill.definition.id : null;
        result.push({
            unitKey: unitKeyForId(unit.ref.id),
            attackIntervalSeconds: hasAction(unit)
                ? resolveAttackPeriod(unit) / TICKS_PER_SECOND
                : null,
            skillSlot: skillId === null ? null : resolveSkillSlot(unit.definition.id, skillId),
            moving:
                before !== undefined &&
                isPresent(before) &&
                isPresent(unit) &&
                (before.position[0] !== unit.position[0] ||
                    before.position[1] !== unit.position[1]),
        });
    }

    return result;
}

/**
 * Preserve the settlement order of the actual battle events. Deployment is
 * inferred before those events for new units, since Core has no arrival event.
 * Core settles a step at previous.tick and increments the tick at return.
 */
export function extractSpineCues(previous: BattleState, current: BattleState): readonly SpineCue[] {
    const cues: SpineCue[] = [];
    for (const unit of allUnits(current)) {
        if (
            unit.lifecycle === "ACTIVE" &&
            isPresent(unit) &&
            unit.ref.get(previous) === undefined
        ) {
            cues.push({
                type: "DEPLOYED",
                unitKey: unitKeyForId(unit.ref.id),
                timeSeconds: previous.tick / TICKS_PER_SECOND,
            });
        }
    }

    for (const event of current.events) {
        const timeSeconds = event.tick / TICKS_PER_SECOND;
        if (isContentEvent(event, attackStarted)) {
            cues.push({
                type: "ATTACK_STARTED",
                unitKey: unitKeyForId(event.payload.sourceUnitId),
                timeSeconds,
            });
            continue;
        }
        if (isContentEvent(event, skillStartupStarted)) {
            cues.push({
                type: "SKILL_STARTUP_STARTED",
                unitKey: unitKeyForId(event.payload.sourceUnitId),
                timeSeconds,
            });
            continue;
        }
        if (isContentEvent(event, skillStartupEnded)) {
            cues.push({
                type: "SKILL_STARTUP_ENDED",
                unitKey: unitKeyForId(event.payload.sourceUnitId),
                timeSeconds,
            });
            continue;
        }
        switch (event.type) {
            case "ACTION_CANCELLED":
                cues.push({
                    type: event.type,
                    unitKey: unitKeyForId(event.sourceUnitId),
                    timeSeconds,
                });
                break;
            case "SKILL_ACTIVATED":
            case "SKILL_ENDED":
                cues.push({ type: event.type, unitKey: unitKeyForId(event.unitId), timeSeconds });
                break;
            case "UNIT_REMOVED":
                cues.push({
                    type: "REMOVED",
                    unitKey: unitKeyForId(event.unitId),
                    timeSeconds,
                    death: event.reason === "DEATH",
                });
                break;
            case "CONTENT":
            case "ACTION_RELEASED":
            case "ACTION_FINISHED":
            case "DAMAGE":
            case "HEAL":
            case "ELEMENTAL_INJURY":
            case "ELEMENTAL_INJURY_HEALED":
            case "ELEMENTAL_BURST":
                break;
        }
    }

    return cues;
}

/**
 * Independent, optional animation presentation. Feed each forward tick once;
 * reset to the pre-fork anchor before consuming the new timeline's ticks.
 */
export class SpineProjection {
    private current: BattleState;
    private units: readonly SpineUnitFrame[];
    private cues: SpineCue[] = [];
    private launchTimes: Record<string, number> = {};
    private revision = 0;

    constructor(
        initial: BattleState,
        private readonly resolveSkillSlot: SpineSkillSlotResolver = () => null,
    ) {
        this.current = initial;
        this.units = projectSpineUnits(initial, initial, resolveSkillSlot);
    }

    reset(state: BattleState): void {
        this.current = state;
        this.units = projectSpineUnits(state, state, this.resolveSkillSlot);
        this.cues = [];
        this.launchTimes = {};
        this.revision += 1;
    }

    ingest(state: BattleState): void {
        if (state.tick <= this.current.tick) {
            return;
        }
        this.cues.push(...extractSpineCues(this.current, state));
        if (state.execution.nextProjectileId !== this.current.execution.nextProjectileId) {
            for (const shot of allProjectiles(state)) {
                if (!shot.ref.get(this.current)) {
                    this.launchTimes[projectileKeyForId(shot.id)] =
                        this.current.tick / TICKS_PER_SECOND;
                }
            }
        }
        this.units = projectSpineUnits(this.current, state, this.resolveSkillSlot);
        this.current = state;
    }

    /**
     * Drain cues exactly once. BoardScene takes discrete facts from the current
     * tick; animation time therefore follows that tick plus its sub-tick
     * progress, not the one-tick-delayed position interpolation clock. A
     * settled tick (initial/seek/manual step) has no sub-tick extrapolation.
     */
    frame(previous: BattleState, alpha: number): SpineFrame {
        const fraction = previous.tick === this.current.tick ? 0 : Math.max(0, Math.min(1, alpha));
        const result: SpineFrame = {
            timeSeconds: (this.current.tick + fraction) / TICKS_PER_SECOND,
            revision: this.revision,
            units: this.units,
            cues: this.cues,
            launchTimes: this.launchTimes,
        };
        this.cues = [];
        this.launchTimes = {};

        return result;
    }
}
