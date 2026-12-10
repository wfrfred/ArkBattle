import type { Ref } from "../../../common/ref.js";
import type { State as BattleState, Result } from "../../../battle/state.js";
import type { ApplyWay } from "../../../battle/resource/damage.js";
import type { Unit } from "../../unit.js";
import type { Action as ActionCapability } from "./capability.js";
import type { Action } from "./action.js";
import type { Execution } from "./execution.js";

export type Id = string;

export type Period =
    | { readonly type: "ATTACK_SPEED" }
    | { readonly type: "FIXED"; readonly ticks: number }
    | { readonly type: "TIME_RATE"; readonly mode: "PERIOD"; readonly ticks: number }
    | {
          readonly type: "TIME_RATE";
          readonly mode: "DELTA";
          readonly ticks: number;
          readonly initialTicks: number;
      };

export type End =
    { readonly type: "FINISHED" } | { readonly type: "CANCELLED"; readonly reason: string };

export type ActionCallback<P extends object, E extends object, H extends object, R> = (
    battle: BattleState,
    host: Ref<Unit & ActionCapability & H>,
    self: Action<P, E>,
) => R;

export type ExecutionCallback<
    P extends object,
    E extends object,
    H extends object,
    R = BattleState,
> = (
    battle: BattleState,
    host: Ref<Unit & ActionCapability & H>,
    self: Execution<E>,
    action: Ref<Action<P, E>>,
) => R;

export interface Definition<
    P extends object = object,
    E extends object = object,
    H extends object = object,
> {
    readonly id: Id;
    readonly normalAttack: boolean;
    readonly applyWay: ApplyWay;
    readonly period: Period;
    readonly initialize: (battle: BattleState) => Result<P>;
    readonly canAdvanceCooldown?: ActionCallback<P, E, H, boolean>;
    readonly prepare: ActionCallback<P, E, H, Result<E | null>>;
    readonly onStart?: ExecutionCallback<P, E, H>;
    readonly onTick: ExecutionCallback<P, E, H>;
    readonly onEnd?: (
        battle: BattleState,
        host: Ref<Unit & ActionCapability & H>,
        self: Execution<E>,
        action: Ref<Action<P, E>>,
        end: End,
    ) => BattleState;
}
