import type { Result, State as BattleState } from "../../../state.js";
import type { Card, Policy } from "./card.js";
import type { DeployRequest } from "./request.js";
import type { Restrictions } from "./restriction.js";
import type { Hooks } from "../../../../hook.js";
import type * as dp from "./dp/index.js";
import type * as supply from "./supply/supply.js";

/** Invoked after the shared Card checks. Only execute a request accepted on this same state. */
export interface DeploymentBehavior {
    readonly canDeploy: (battle: BattleState, request: DeployRequest) => boolean;
    readonly deploy: (battle: BattleState, request: DeployRequest) => BattleState;
}

export type Definition<S extends object = object, P extends Policy = Policy> = {
    readonly deployment: DeploymentBehavior;
    readonly acceptsUnitPlacement: (battle: BattleState, request: DeployRequest) => boolean;
    readonly selectionRestrictions: Restrictions["selectionRestrictions"];
    readonly slot: number;
    readonly hooks: Hooks;
    readonly initialize: (battle: BattleState) => Result<S>;
} & {
    [K in Policy]: {
        readonly policy: K;
        readonly dp: dp.Definition<K>;
        readonly supply: supply.Definition<K>;
        readonly onTick?: (battle: BattleState, self: Card<NoInfer<S>, K>) => BattleState;
    };
}[P];
