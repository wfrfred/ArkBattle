import type { State as BattleState } from "arkbattle/core/battle/index.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import { currentAttack } from "arkbattle/content/common/actions/attack.js";
import { currentSkillStage } from "arkbattle/content/common/actions/event.js";
import { currentMode } from "arkbattle/content/common/mode.js";
import { all as allUnits, ref, type Unit } from "arkbattle/core/unit/index.js";
import {
    hasAction,
    resolveAttackPeriod,
    type ActionCapability,
} from "arkbattle/core/unit/capability/action/index.js";
import { hasLocomotion, isMoving } from "arkbattle/core/unit/capability/locomotion/index.js";
import { isPresent } from "arkbattle/core/unit/capability/presence/index.js";
import { hasSkill } from "arkbattle/core/unit/capability/skill/index.js";
import type { BoardSnapshot, SceneEvent } from "../scene/index.js";
import type { SpineFrame, SpineUnitFrame } from "../spine/frame.js";
import { projectBattleSnapshot, unitKeyForId, type UnitLabelResolver } from "./battle.js";
import { projectEvents, type AnimationTrack, type ContentPresentation } from "./events.js";

export type SpineSkillSlotResolver = (definitionId: string, skillId: string) => number | null;

function pendingVariant(unit: Unit & ActionCapability): SpineUnitFrame["pendingAttack"] {
    const attack = currentAttack(unit);
    if (attack === undefined) {
        return undefined;
    }
    const { variant, attackHit } = attack.state.round;
    if (variant === undefined || attackHit !== undefined) {
        return undefined;
    }
    return { actionId: unit.action.actions.getByExecution(ref(attack))!.definition.id, variant };
}

export function projectSpineUnits(
    current: BattleState,
    resolveSkillSlot: SpineSkillSlotResolver = () => null,
): readonly SpineUnitFrame[] {
    const result: SpineUnitFrame[] = [];
    for (const unit of allUnits(current)) {
        if (unit.lifecycle !== "ACTIVE") {
            continue;
        }
        const skill = hasSkill(unit) ? unit.skill : null;
        const skillId = skill?.definition.id ?? null;
        const mode = currentMode(current, unit);
        const pendingAttack = hasAction(unit) ? pendingVariant(unit) : undefined;
        result.push({
            unitKey: unitKeyForId(unit.ref.id),
            ...(mode !== null && { mode }),
            ...(pendingAttack && { pendingAttack }),
            attackIntervalSeconds: hasAction(unit)
                ? resolveAttackPeriod(unit) / TICKS_PER_SECOND
                : null,
            skillId,
            ...(skill?.activation && { skillStage: currentSkillStage(skill.activation) }),
            skillSlot: skillId === null ? null : resolveSkillSlot(unit.definition.id, skillId),
            moving: hasLocomotion(unit) && isPresent(unit) && isMoving(current, unit),
        });
    }

    return result;
}

export class BattleProjection {
    private readonly animation: AnimationTrack = { attacks: new Map(), cues: [] };
    private tick: number;
    private units: readonly SpineUnitFrame[];
    private revision = 0;

    constructor(
        initial: BattleState,
        private readonly resolveSkillSlot: SpineSkillSlotResolver = () => null,
        private readonly content?: ContentPresentation,
    ) {
        this.tick = initial.tick;
        this.units = projectSpineUnits(initial, resolveSkillSlot);
        this.restoreAttacks(initial);
    }

    private restoreAttacks(state: BattleState): void {
        this.animation.attacks.clear();
        for (const unit of allUnits(state)) {
            if (!hasAction(unit)) {
                continue;
            }
            const execution = currentAttack(unit);
            if (execution) {
                this.animation.attacks.set(ref(unit), ref(execution));
            }
        }
    }

    reset(state: BattleState): void {
        this.tick = state.tick;
        this.units = projectSpineUnits(state, this.resolveSkillSlot);
        this.restoreAttacks(state);
        this.animation.cues.length = 0;
        this.revision += 1;
    }

    snapshot(state: BattleState, resolveLabel: UnitLabelResolver): BoardSnapshot {
        return projectBattleSnapshot(state, resolveLabel, this.content);
    }

    ingest(state: BattleState): readonly SceneEvent[] {
        if (state.tick <= this.tick) {
            return [];
        }

        const events = projectEvents(state, this.content, this.animation);
        this.units = projectSpineUnits(state, this.resolveSkillSlot);
        this.tick = state.tick;
        return events;
    }

    /**
     * Drain cues exactly once. BoardScene takes discrete facts from the current
     * tick; animation time therefore follows that tick plus its sub-tick
     * progress, not the one-tick-delayed position interpolation clock. A
     * settled tick (initial/seek/manual step) has no sub-tick extrapolation.
     */
    spineFrame(previous: BattleState, alpha: number): SpineFrame {
        const fraction = previous.tick === this.tick ? 0 : Math.max(0, Math.min(1, alpha));
        const result: SpineFrame = {
            timeSeconds: (this.tick + fraction) / TICKS_PER_SECOND,
            revision: this.revision,
            units: this.units,
            cues: this.animation.cues.splice(0),
        };

        return result;
    }
}
