import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import type { Unit } from "../../../../core/unit/index.js";

export interface DroneStacks {
    readonly lastTarget: Ref<Unit> | null;
    readonly stacks: number;
}

export interface StackParameters {
    readonly initialScale: number;
    readonly scalePerStack: number;
    readonly maxStacks: number;
    readonly maxScale: number;
}

export function resolveStacks(trait: Blackboard): StackParameters {
    return {
        initialScale: value(trait, "init_atk_scale"),
        scalePerStack: value(trait, "delta_atk_scale"),
        maxStacks: value(trait, "max_stack_cnt"),
        maxScale: value(trait, "max_atk_scale"),
    };
}

export interface DroneSlots {
    readonly drones: readonly DroneStacks[];
}

export function initialDrones(count: number): DroneSlots {
    return { drones: Array.from({ length: count }, () => ({ lastTarget: null, stacks: 0 })) };
}

function advanceStacks(current: DroneStacks, target: Ref<Unit>, parameters: StackParameters) {
    const stacks =
        current.lastTarget === target ? Math.min(parameters.maxStacks, current.stacks + 1) : 0;

    return {
        state: { lastTarget: target, stacks },
        value: Math.min(
            parameters.maxScale,
            parameters.initialScale + parameters.scalePerStack * stacks,
        ),
    };
}

export function advanceDrone<P extends DroneSlots>(
    battle: BattleState,
    action: Ref<actions.Action<P>>,
    target: Ref<Unit>,
    parameters: StackParameters,
    slot: number,
) {
    const { state } = action.get(battle)!;
    const current = state.drones[slot];
    if (current === undefined) {
        throw new RangeError("unknown drone slot");
    }

    const advanced = advanceStacks(current, target, parameters);

    return {
        state: actions.setState(battle, action, {
            ...state,
            drones: state.drones.map((drone, index) => (index === slot ? advanced.state : drone)),
        }),
        value: advanced.value,
    };
}
