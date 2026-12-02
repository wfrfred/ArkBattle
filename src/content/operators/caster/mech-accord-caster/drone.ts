import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import type { Unit } from "../../../../core/unit/index.js";

export interface DroneStacks {
    readonly lastTarget: Ref<Unit> | null;
    readonly stacks: number;
}

interface StackParameters {
    readonly initialScale: number;
    readonly scalePerStack: number;
    readonly maxStacks: number;
    readonly maxScale: number;
}

export function advanceDrone<P extends DroneStacks>(
    battle: BattleState,
    action: Ref<actions.Action<P>>,
    target: Ref<Unit>,
    parameters: StackParameters,
) {
    const { state } = action.get(battle)!;
    const stacks =
        state.lastTarget === target ? Math.min(parameters.maxStacks, state.stacks + 1) : 0;

    return {
        state: actions.setState(battle, action, { ...state, lastTarget: target, stacks }),
        value: Math.min(
            parameters.maxScale,
            parameters.initialScale + parameters.scalePerStack * stacks,
        ),
    };
}
