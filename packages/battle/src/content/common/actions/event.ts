import {
    defineContentEvent,
    emitContentEvent,
    type ContentEventKey,
    type State as BattleState,
} from "../../../core/battle/index.js";
import { ref, type Ref } from "../../../core/common/ref.js";
import type { WorldPosition } from "../../../core/geometry/coordinate.js";
import type { Execution, ExecutionRef } from "../../../core/unit/capability/action/index.js";
import type { Activation, ActivationRef } from "../../../core/unit/capability/skill/index.js";
import type { Unit } from "../../../core/unit/index.js";

export interface ActionStart {
    readonly execution: ExecutionRef;
    readonly actionId: string;
    readonly variant: string | null;
    readonly timeFactor: number;
}

export const actionStarted = defineContentEvent<ActionStart>("action.started");

export function reportAction(
    battle: BattleState,
    self: Execution,
    timeFactor = 1,
    variant: string | null = null,
): BattleState {
    const execution = ref(self);
    const unit = execution.host.get(battle)!;
    const action = unit.action.actions.getByExecution(execution)!;

    return emitContentEvent(battle, actionStarted, {
        execution,
        actionId: action.definition.id,
        variant,
        timeFactor,
    });
}

export const attackStarted = defineContentEvent<
    ActionStart & {
        readonly target: Ref<Unit>;
        readonly normalAttack: boolean;
        readonly beginUntilTick: number | null;
    }
>("attack.started");

export interface Impact {
    readonly actionId: string;
    readonly execution: ExecutionRef;
    readonly target: Ref<Unit>;
    readonly position: WorldPosition;
}

export const attackImpact = defineContentEvent<Impact>("attack.impact");

export const healingImpact = defineContentEvent<Impact>("healing.impact");

function reportImpact(key: ContentEventKey<Impact>) {
    return (battle: BattleState, execution: ExecutionRef, target: Ref<Unit>): BattleState => {
        const owner = execution.host.get(battle);
        const action = owner?.action.actions.getByExecution(execution);
        const recipient = target.get(battle);
        if (action?.execution.lifecycle !== "ACTIVE" || recipient?.lifecycle !== "ACTIVE") {
            return battle;
        }

        return emitContentEvent(battle, key, {
            execution,
            actionId: action.definition.id,
            target,
            position: recipient.position,
        });
    };
}

export const reportAttackImpact = reportImpact(attackImpact);

export const reportHealingImpact = reportImpact(healingImpact);

export const actionBodyStarted = defineContentEvent<{
    readonly execution: ExecutionRef;
    readonly actionId: string;
    readonly normalAttack: boolean;
    readonly timeFactor: number;
}>("action.body.started");

export const attackSessionEnded = defineContentEvent<{
    readonly host: Ref<Unit>;
    readonly actionId: string;
}>("attack.session.ended");

export const skillStage = Symbol("skill.stage");

export function currentSkillStage(activation: Activation): number {
    const state = activation.state;

    return skillStage in state && typeof state[skillStage] === "number" ? state[skillStage] : 0;
}

export const skillStageStarted = defineContentEvent<{
    readonly activation: ActivationRef;
    readonly index: number;
}>("skill.stage.started");

export const skillStartupStarted = defineContentEvent<{
    readonly execution: ExecutionRef;
}>("skill.startup.started");

export const skillStartupEnded = defineContentEvent<{
    readonly execution: ExecutionRef;
}>("skill.startup.ended");
