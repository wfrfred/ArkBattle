import type { Seed } from "arkbattle/core/common/rng.js";
import type { OperatorConfiguration } from "arkbattle/content/operators/resolver.js";
import type { TilePosition } from "arkbattle/core/geometry/coordinate.js";
import type { Direction } from "arkbattle/core/geometry/direction.js";
import type { Id as UnitId } from "arkbattle/core/unit/index.js";
import type { ChessDefinition, ChessId } from "../chess/chess.js";
import type { Ref } from "../ref.js";
import type { Covenant, LayerBalance, LayerRewards } from "../covenant/index.js";
import type { BattleGrant } from "../effects.js";
import type { EquipmentId } from "../equipment/index.js";
import type { Source as GarrisonSource } from "../garrison/garrison.js";
import type { MatchState } from "../match.js";
import type { Bounty, EncounterEnemy } from "../phase.js";
import type { PlayerIndex, PlayerState } from "../player.js";

export interface VersionSet {
    readonly rules: string;
    readonly battle: string;
}

export interface BattleRules {
    readonly assistStageId: string | null;
    readonly localObjectives?: (match: MatchState, player: Ref<PlayerState>) => readonly string[];
}

export type BossDefinition =
    | { readonly type: "FINAL"; readonly id: string }
    | {
          readonly type: "HIDDEN";
          readonly id: string;
          readonly unlock: (match: MatchState, plan: BattlePlan, result: BatchResult) => boolean;
      };

export interface LockedEquipment {
    readonly id: EquipmentId;
    readonly definitionId: string;
    readonly progress: number;
}

export interface LockedChess {
    readonly id: ChessId;
    readonly definitionId: string;
    readonly normalId: string;
    readonly operatorId: string;
    readonly configuration: OperatorConfiguration;
    readonly isGolden: boolean;
    readonly tier: ChessDefinition["tier"];
    readonly equipment: readonly (LockedEquipment | null)[];
    readonly covenants: readonly Covenant[];
    readonly garrisons: readonly {
        readonly source: GarrisonSource;
        readonly definitionId: string;
        readonly state: object;
    }[];
}

export interface CovenantBalance extends LayerBalance {
    readonly id: Covenant;
}

export interface LockedCovenant extends CovenantBalance {
    readonly naturalCount: number;
    readonly count: number;
    readonly tier: number;
    readonly members: readonly ChessId[];
    readonly beneficiaries: readonly ChessId[];
    readonly claimedMilestones: readonly number[];
}

export type LockedUnit =
    | { readonly type: "OPERATOR"; readonly chess: ChessId }
    | { readonly type: "SUMMON"; readonly owner: ChessId; readonly summonId: string };

export interface LockedPlacement {
    readonly id: UnitId;
    readonly unit: LockedUnit;
    readonly tile: TilePosition;
    readonly direction: Direction | null;
}

export interface LockedFormation {
    readonly bench: readonly (LockedUnit | null)[];
    readonly placements: readonly LockedPlacement[];
    readonly deploymentLimit: number;
}

export interface LockedPlayer {
    readonly player: PlayerIndex;
    readonly region: number;
    readonly lifePoints: number;
    readonly strategyId: string;
    readonly chess: readonly LockedChess[];
    readonly formation: LockedFormation;
    readonly covenants: readonly LockedCovenant[];
    readonly grants: readonly BattleGrant[];
    readonly continuation: Continuation | null;
}

export interface OperatorSnapshot {
    readonly chess: ChessId;
    readonly hpRatio: number;
    readonly spRatio: number;
    readonly respawnRatio: number;
}

export interface SummonSnapshot {
    readonly placement: UnitId;
    readonly spRatio: number;
}

export interface Continuation {
    readonly operators: readonly OperatorSnapshot[];
    readonly summons: readonly SummonSnapshot[];
}

export interface PlannedEnemy extends EncounterEnemy {
    readonly id: string;
    readonly player: PlayerIndex;
}

export interface LocalObjective {
    readonly player: PlayerIndex;
    readonly id: string;
}

export interface ObjectiveResult extends LocalObjective {
    readonly completed: boolean;
}

export type BatchId = `${number}:${"NORMAL" | "ASSIST" | "BOSS"}`;

export type BattleId = `${BatchId}:${number}`;

export interface PlannedBattle {
    readonly id: BattleId;
    readonly stageId: string;
    readonly seed: Seed;
    readonly participants: readonly LockedPlayer[];
    readonly enemies: readonly PlannedEnemy[];
    readonly localObjectives: readonly LocalObjective[];
    readonly defenseLife: number | null;
}

export interface SharedObjectivePlan {
    readonly id: string;
    readonly battles: readonly BattleId[];
}

export interface BattlePlan {
    readonly id: BatchId;
    readonly matchId: string;
    readonly versions: VersionSet;
    readonly round: number;
    readonly type: "NORMAL" | "ASSIST" | "BOSS";
    readonly battles: readonly PlannedBattle[];
    readonly sharedObjectives: readonly SharedObjectivePlan[];
}

export interface PlayerPerformance {
    readonly survived: boolean;
    readonly perfect: boolean;
    readonly survivingOperators: number;
}

export interface PlayerResult extends PlayerPerformance {
    readonly player: PlayerIndex;
    readonly covenants: readonly CovenantBalance[];
    readonly continuation: Continuation | null;
}

export interface DefeatedEnemy {
    readonly id: string;
    readonly type: "DEFEATED";
    readonly defeatedBy: PlayerIndex | null;
}

export interface LeakedEnemy {
    readonly id: string;
    readonly type: "LEAKED";
    readonly lifeLoss: number;
}

export type ResolvedEnemy =
    | DefeatedEnemy
    | LeakedEnemy
    | {
          readonly id: string;
          readonly type: "LEAKED";
          readonly lifeLoss: null;
      };

export interface SharedObjectiveContribution {
    readonly id: string;
    readonly damage: number;
}

export interface SharedObjectiveResult {
    readonly id: string;
    readonly remainingLife: number;
}

export interface BattleResult {
    readonly id: BattleId;
    readonly players: readonly PlayerResult[];
    readonly enemies: readonly ResolvedEnemy[];
    readonly localObjectives: readonly ObjectiveResult[];
    readonly defenseLife: number | null;
    readonly contributions: readonly SharedObjectiveContribution[];
}

export interface BatchResult {
    readonly matchId: string;
    readonly batchId: BatchId;
    readonly versions: VersionSet;
    readonly battles: readonly BattleResult[];
    readonly sharedObjectives: readonly SharedObjectiveResult[];
}

export type CovenantResult = CovenantBalance & LayerRewards;

interface SettledPlayer extends PlayerPerformance {
    readonly player: PlayerIndex;
    readonly covenants: readonly CovenantResult[];
    readonly localObjectives: readonly ObjectiveResult[];
}

export interface NormalSettlement {
    readonly players: readonly SettledPlayer[];
    readonly enemies: readonly (EncounterEnemy & {
        readonly player: PlayerIndex;
        readonly result: DefeatedEnemy | LeakedEnemy;
    })[];
}

export interface SettledEnemy extends PlannedEnemy {
    readonly initial: Omit<DefeatedEnemy, "id"> | Omit<LeakedEnemy, "id">;
    readonly assist: Omit<DefeatedEnemy, "id"> | { readonly type: "LEAKED" } | null;
}

export interface BattleSettledContext extends Omit<SettledPlayer, "player"> {
    readonly player: Ref<PlayerState>;
    readonly assist: PlayerPerformance | null;
    readonly lifeLoss: number;
    readonly enemies: readonly SettledEnemy[];
    readonly bounties: readonly Bounty[];
    readonly sharedObjectives: readonly SharedObjectiveResult[];
}
