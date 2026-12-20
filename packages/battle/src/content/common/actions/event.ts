import { defineContentEvent } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import type { ExecutionRef } from "../../../core/unit/capability/action/index.js";
import type { Activation, ActivationRef } from "../../../core/unit/capability/skill/index.js";
import type { Unit } from "../../../core/unit/index.js";

export const attackStarted = defineContentEvent<{
    readonly execution: ExecutionRef;
    readonly target: Ref<Unit>;
    readonly normalAttack: boolean;
    readonly beginUntilTick: number | null;
    readonly timeFactor: number;
}>("attack.started");

export const actionBodyStarted = defineContentEvent<{
    readonly execution: ExecutionRef;
    readonly normalAttack: boolean;
    readonly timeFactor: number;
}>("action.body.started");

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
