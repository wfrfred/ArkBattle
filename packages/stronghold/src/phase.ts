import type { Seed } from "arkbattle/core/common/rng.js";
import type { SharedSelection } from "./choice.js";
import type { PlayerIndex } from "./player.js";

export interface Encounter {
    readonly enemies: ReadonlyMap<PlayerIndex, readonly string[]>;
}

export interface PlannedBattle {
    readonly stageId: string;
    readonly players: readonly PlayerIndex[];
    readonly seed: Seed;
}

export interface BattlePlan {
    readonly type: "NORMAL" | "ASSIST" | "BOSS";
    readonly encounter: Encounter;
    readonly battles: readonly PlannedBattle[];
}

export interface MatchOutcome {
    readonly cleared: boolean;
    readonly ranking: readonly PlayerIndex[];
}

export type MatchPhase =
    | {
          readonly type: "SPECIAL_PREPARATION";
          readonly encounter: Encounter;
          readonly selection: SharedSelection;
      }
    | {
          readonly type: "PREPARATION";
          readonly encounter: Encounter;
          readonly ready: ReadonlySet<PlayerIndex>;
      }
    | { readonly type: "BATTLE"; readonly plan: BattlePlan }
    | { readonly type: "FINISHED"; readonly outcome: MatchOutcome };
