import type { Seed } from "arkbattle/core/common/rng.js";
import type { ChessDefinition, ChessId } from "../chess/chess.js";
import type { Covenant } from "../covenant/index.js";
import type { BattleGrant } from "../effects.js";
import type { EquipmentId } from "../equipment/index.js";
import type { FormationState, Placement } from "../formation/index.js";
import type { GarrisonSource } from "../garrison.js";
import type { MatchState } from "../match.js";
import type { Bounty } from "../phase.js";
import type { PlayerIndex } from "../player.js";

export interface VersionSet {
    readonly rules: string;
    readonly battle: string;
}

export interface BattleRules {
    readonly assist?: boolean;
    readonly assistStageId?: string;
    readonly localObjectives?: (match: MatchState, player: PlayerIndex) => readonly string[];
    readonly unlockHidden?: (match: MatchState, plan: BattlePlan, result: BatchResult) => boolean;
}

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
    readonly configuration: ChessDefinition["configuration"];
    readonly isGolden: boolean;
    readonly tier: ChessDefinition["tier"];
    readonly equipment: readonly (LockedEquipment | null)[];
    readonly covenants: readonly Covenant[];
    readonly garrisons: readonly {
        readonly source: GarrisonSource;
        readonly definitionId: string;
        readonly progress: number;
    }[];
}

export interface CovenantBalance {
    readonly id: Covenant;
    readonly permanent: number;
    readonly temporary: number;
}

export interface LockedCovenant extends CovenantBalance {
    readonly naturalCount: number;
    readonly count: number;
    readonly tier: number;
    readonly members: readonly ChessId[];
    readonly beneficiaries: readonly ChessId[];
    readonly claimedMilestones: readonly number[];
    readonly milestones: readonly number[];
}

export interface LockedPlayer {
    readonly player: PlayerIndex;
    readonly region: number;
    readonly lifePoints: number;
    readonly strategyId: string;
    readonly chess: readonly LockedChess[];
    readonly formation: Pick<FormationState, "bench" | "placements" | "deploymentLimit">;
    readonly covenants: readonly LockedCovenant[];
    readonly grants: readonly BattleGrant[];
}

export interface OperatorSnapshot {
    readonly chess: ChessId;
    readonly hpRatio: number;
    readonly spRatio: number;
    readonly respawnRatio: number;
}

export interface SummonSnapshot {
    readonly placement: Placement["id"];
    readonly spRatio: number;
}

export interface Continuation {
    readonly player: PlayerIndex;
    readonly operators: readonly OperatorSnapshot[];
    readonly summons: readonly SummonSnapshot[];
}

export interface PlannedEnemy {
    readonly id: string;
    readonly player: PlayerIndex;
    readonly enemy: string;
    readonly bounty: Bounty | null;
    readonly pendingLoss?: number;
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
    readonly continuation: readonly Continuation[] | null;
    readonly defenseLife: number | null;
}

export interface SharedObjectivePlan {
    readonly id: string;
    readonly battles: readonly BattleId[];
}

export interface RoundSettlement {
    readonly cleared: boolean;
    readonly normal: readonly BattleResult[];
}

export interface BattlePlan {
    readonly id: BatchId;
    readonly matchId: string;
    readonly versions: VersionSet;
    readonly round: number;
    readonly type: "NORMAL" | "ASSIST" | "BOSS";
    readonly battles: readonly PlannedBattle[];
    readonly sharedObjectives: readonly SharedObjectivePlan[];
    readonly encounter: readonly PlannedEnemy[];
    readonly settlement: RoundSettlement;
}

export interface CovenantResult extends CovenantBalance {
    readonly newMilestones?: readonly number[];
    readonly crossings?: number;
}

export interface PlayerResult {
    readonly player: PlayerIndex;
    readonly survived: boolean;
    readonly perfect: boolean;
    readonly covenants: readonly CovenantResult[];
    readonly continuation?: Continuation;
}

export interface ResolvedEnemy {
    readonly id: string;
    readonly player: PlayerIndex;
    readonly defeatedBy: PlayerIndex | null;
    readonly lifeLoss: number;
}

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
    readonly end: "VICTORY" | "DEFEAT";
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

export interface BattleSettledContext {
    readonly player: PlayerIndex;
    readonly survived: boolean;
    readonly perfect: boolean;
    readonly assist: PlayerResult | null;
    readonly lifeLoss: number;
    readonly defeated: readonly ResolvedEnemy[];
    readonly leaked: readonly ResolvedEnemy[];
    readonly bounties: readonly Bounty[];
    readonly localObjectives: readonly ObjectiveResult[];
    readonly covenants: readonly CovenantResult[];
    readonly sharedObjectives: readonly SharedObjectiveResult[];
}
