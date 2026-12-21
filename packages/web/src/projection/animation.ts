import type { State as BattleState } from "arkbattle/core/battle/index.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import type { Unit } from "arkbattle/core/unit/index.js";
import type { Activation, ActivationRef } from "arkbattle/core/unit/capability/skill/index.js";
import type { ExecutionRef } from "arkbattle/core/unit/capability/action/index.js";
import { isInSession } from "arkbattle/content/common/actions/session.js";
import type { ActionStart } from "arkbattle/content/common/actions/event.js";
import type { SpineCue, ChannelTime, ActionStartCue } from "../spine/frame.js";
import type { ContentPresentation } from "./events.js";

export class AnimationTrack {
    readonly cues: SpineCue[] = [];
    private readonly owners = new WeakMap<ExecutionRef | ActivationRef, number>();
    private readonly actions = new WeakMap<ExecutionRef, number>();
    private next = 0;

    owner(reference: ExecutionRef | ActivationRef): number {
        let owner = this.owners.get(reference);
        if (owner === undefined) {
            owner = ++this.next;
            this.owners.set(reference, owner);
        }
        return owner;
    }

    action(execution: ExecutionRef): number {
        const owner = this.owner(execution);
        this.actions.set(execution, owner);
        return owner;
    }

    find(execution: ExecutionRef): number | undefined {
        return this.actions.get(execution);
    }
}

export function skillTime(
    battle: BattleState,
    unit: Unit,
    activation: Activation,
    content?: ContentPresentation,
): ChannelTime {
    const end = content?.modules?.get(unit.definition.id)?.skillEndsAtTick?.(battle, unit);
    const { duration, startedAtTick } = activation;
    const deadline =
        end === undefined ? (duration.type === "TIME" ? duration.endsAtTick : null) : end;
    return {
        startedAtSeconds: startedAtTick / TICKS_PER_SECOND,
        endsAtSeconds: deadline === null ? null : deadline / TICKS_PER_SECOND,
    };
}

export function projectAction(
    battle: BattleState,
    animation: AnimationTrack,
    start: ActionStart,
    content?: ContentPresentation,
): ActionStartCue {
    const { execution, actionId, variant, timeFactor } = start;
    const unit = execution.host.get(battle);
    const module = unit && content?.modules?.get(unit.definition.id);
    const selected = module?.actionMode?.(start);
    const mode = selected === undefined && unit ? module?.mode?.(battle, unit) : selected;
    const endOnRelease = module?.endOnRelease?.(start);
    const state = unit?.action.actions.get(actionId)?.state;
    return {
        owner: animation.action(execution),
        actionId,
        variant,
        timeFactor,
        mode: mode ?? null,
        ...(endOnRelease && { endOnRelease }),
        ...(state && isInSession(state) && { session: true }),
    };
}
