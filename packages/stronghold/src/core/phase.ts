import type { BattlePlan } from "./battle/index.js";
import type { SharedSelection } from "./decision.js";
import type { PlayerIndex } from "./player.js";

export interface Bounty {
    readonly id: string;
    readonly player: PlayerIndex;
    readonly enemy: string;
    readonly reward: number;
    readonly condition: "DEFEAT" | "PERFECT";
}

export interface Encounter {
    readonly enemies: ReadonlyMap<PlayerIndex, readonly string[]>;
    readonly selections?: readonly {
        readonly player: PlayerIndex;
        readonly selection: string;
        readonly option: string;
    }[];
    readonly bounties?: readonly Bounty[];
}

export interface MatchOutcome {
    readonly reason: "ELIMINATED" | "COMPLETED" | "BOSS_DEFEATED" | "BOSS_FAILED";
    readonly cleared: boolean;
    readonly ranking: readonly PlayerIndex[];
}

export type MatchPhase =
    | {
          readonly type: "SPECIAL_PREPARATION";
          readonly encounter: Encounter;
          readonly selection: SharedSelection | null;
      }
    | {
          readonly type: "PREPARATION";
          readonly encounter: Encounter;
          readonly closing: boolean;
          readonly ready: ReadonlySet<PlayerIndex>;
      }
    | { readonly type: "BATTLE"; readonly plan: BattlePlan }
    | { readonly type: "FINISHED"; readonly outcome: MatchOutcome };
