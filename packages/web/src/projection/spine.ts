import type { State as BattleState } from "arkbattle/core/battle/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import { currentAttack } from "arkbattle/content/common/actions/attack.js";
import { currentSkillStage } from "arkbattle/content/common/actions/event.js";
import { AnimationTrack, projectAction, skillTime } from "./animation.js";
import { all as allUnits, ref, type Unit } from "arkbattle/core/unit/index.js";
import {
    hasAction,
    resolveAttackPeriod,
    type ActionCapability,
    type Execution,
} from "arkbattle/core/unit/capability/action/index.js";
import { hasLocomotion, isMoving } from "arkbattle/core/unit/capability/locomotion/index.js";
import { isPresent } from "arkbattle/core/unit/capability/presence/index.js";
import { hasSkill, startupExecution } from "arkbattle/core/unit/capability/skill/index.js";
import type { BoardSnapshot, SceneEvent } from "../scene/index.js";
import type { SpineFrame, SpineUnitFrame } from "../spine/frame.js";
import { projectSnapshot, unitKeyForId, type UnitLabelResolver } from "./battle.js";
import { projectEvents, type ContentPresentation } from "./events.js";

export type SpineSkillSlotResolver = (definitionId: string, skillId: string) => number | null;

function latestAction(unit: Unit & ActionCapability): Execution | undefined {
    const startup = hasSkill(unit) ? startupExecution(unit) : null;
    let latest: Execution | undefined;
    for (const { execution } of unit.action.actions.values()) {
        if (
            execution?.lifecycle === "ACTIVE" &&
            execution !== startup &&
            (!latest || execution.id > latest.id)
        ) {
            latest = execution;
        }
    }
    return latest;
}

function pendingAction(
    battle: BattleState,
    unit: Unit & ActionCapability,
    animation: AnimationTrack,
    content?: ContentPresentation,
): SpineUnitFrame["pendingAction"] {
    const attack = currentAttack(unit);
    const current = attack ?? latestAction(unit);
    if (!current) {
        return undefined;
    }

    const execution = ref(current);
    const { definition } = unit.action.actions.getByExecution(execution)!;
    const timing = attack?.state.clock.timing;
    const start = projectAction(
        battle,
        animation,
        {
            execution,
            actionId: definition.id,
            variant: attack?.state.round.variant ?? null,
            timeFactor: timing?.timeFactor ?? 1,
        },
        content,
    );
    if (start.endOnRelease && attack?.state.round.attackHit !== undefined) {
        return undefined;
    }

    return {
        ...start,
        ...(timing && {
            normalAttack: definition.normalAttack,
            hasBegin: timing.beginUntilTick !== null,
        }),
        channelTime: {
            startedAtSeconds: current.startedAtTick / TICKS_PER_SECOND,
            endsAtSeconds: null,
        },
    };
}

export function projectSpineUnits(
    current: BattleState,
    resolveSkillSlot: SpineSkillSlotResolver = () => null,
    content?: ContentPresentation,
): readonly SpineUnitFrame[] {
    return projectUnits(current, resolveSkillSlot, new AnimationTrack(), content);
}

function projectUnits(
    current: BattleState,
    resolveSkillSlot: SpineSkillSlotResolver,
    animation: AnimationTrack,
    content?: ContentPresentation,
): readonly SpineUnitFrame[] {
    const result: SpineUnitFrame[] = [];
    for (const unit of allUnits(current)) {
        if (unit.lifecycle !== "ACTIVE") {
            continue;
        }
        const skill = hasSkill(unit) ? unit.skill : null;
        const skillId = skill?.definition.id ?? null;
        const mode = content?.modules?.get(unit.definition.id)?.mode?.(current, unit) ?? null;
        const pending = hasAction(unit)
            ? pendingAction(current, unit, animation, content)
            : undefined;
        result.push({
            unitKey: unitKeyForId(unit.ref.id),
            ...(mode !== null && { mode }),
            ...(pending && { pendingAction: pending }),
            attackIntervalSeconds: hasAction(unit)
                ? resolveAttackPeriod(unit) / TICKS_PER_SECOND
                : null,
            skillId,
            ...(skill?.activation && {
                skillStage: currentSkillStage(skill.activation),
                activation: {
                    owner: animation.owner(ref(skill.activation)),
                    ...skillTime(current, unit, skill.activation, content),
                },
            }),
            skillSlot: skillId === null ? null : resolveSkillSlot(unit.definition.id, skillId),
            moving: hasLocomotion(unit) && isPresent(unit) && isMoving(current, unit),
        });
    }

    return result;
}

export class BattleProjection {
    // A seek can revisit the same unit. A fork reusing its numeric ID creates a different Ref.
    private readonly hudStarts = new WeakMap<Ref<Unit>, number>();
    private animation = new AnimationTrack();
    private tick: number;
    private units: readonly SpineUnitFrame[];
    private revision = 0;

    constructor(
        initial: BattleState,
        private readonly resolveSkillSlot: SpineSkillSlotResolver = () => null,
        private readonly content?: ContentPresentation,
    ) {
        this.tick = initial.tick;
        this.units = projectUnits(initial, resolveSkillSlot, this.animation, content);
    }

    reset(state: BattleState): void {
        this.tick = state.tick;
        this.animation = new AnimationTrack();
        this.units = projectUnits(state, this.resolveSkillSlot, this.animation, this.content);
        this.revision += 1;
    }

    snapshot(state: BattleState, resolveLabel: UnitLabelResolver): BoardSnapshot {
        return projectSnapshot(state, resolveLabel, this.content, this.hudStarts);
    }

    ingest(state: BattleState): readonly SceneEvent[] {
        if (state.tick <= this.tick) {
            return [];
        }

        const events = projectEvents(state, this.content, this.animation, this.hudStarts);
        this.units = projectUnits(state, this.resolveSkillSlot, this.animation, this.content);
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
