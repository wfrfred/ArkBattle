import type { BattlePlan, NormalSettlement } from "./battle/contract.js";
import type { SharedSelection } from "./decision/decision.js";
import type { Ref } from "./common/ref.js";
import type { PlayerIndex, PlayerState } from "./player.js";

export interface BountyDefinition {
    readonly id: string;
    readonly reward: number;
    readonly condition: "DEFEAT" | "PERFECT";
}

export interface Bounty extends BountyDefinition {
    readonly player: PlayerIndex;
}

export interface EncounterEnemy {
    readonly enemy: string;
    readonly bounty: Bounty | null;
}

export interface Encounter {
    readonly enemies: ReadonlyMap<PlayerIndex, readonly EncounterEnemy[]>;
    readonly selections: readonly {
        readonly player: PlayerIndex;
        readonly selection: string;
        readonly option: string;
    }[];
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
          readonly ready: ReadonlySet<Ref<PlayerState>>;
      }
    | {
          readonly type: "BATTLE";
          readonly plan: BattlePlan;
          readonly normal: NormalSettlement | null;
          readonly settling: boolean;
      }
    | { readonly type: "FINISHED"; readonly outcome: MatchOutcome };
