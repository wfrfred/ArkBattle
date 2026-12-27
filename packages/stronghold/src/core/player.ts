import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import type { Seed } from "arkbattle/core/common/rng.js";
import type { OperatorConfiguration } from "arkbattle/content/operators/resolver.js";
import type { ChessDefinition, ChessDefinitionId, InventoryState } from "./chess/chess.js";
import type { PersonalDecision } from "./decision/decision.js";
import type { Covenant, CovenantState } from "./covenant/index.js";
import type { PlayerEffect } from "./effects.js";
import type { FormationState } from "./formation/index.js";
import type { PoolDefinition, PoolState } from "./pool/index.js";
import type { InitialShop, ShopState } from "./shop/index.js";
import type { StrategyDefinition, StrategyState } from "./strategy.js";

export type PlayerIndex = number & { readonly player: unique symbol };

export function playerIndex(index: number): PlayerIndex {
    assertNonnegativeSafeInteger(index, "player index");

    return index as PlayerIndex;
}

export interface Income {
    readonly source: string;
    readonly amount: number;
}

export interface RoundStatistics {
    readonly purchases: number;
    readonly acquired: number;
    readonly chessGained: number;
    readonly equipmentMerges: number;
    readonly equipmentUpgrades: number;
    readonly promotions: number;
    readonly sold: number;
    readonly spent: number;
    readonly refreshes: number;
    readonly manualRefreshes: number;
}

export function emptyStatistics(): RoundStatistics {
    return {
        purchases: 0,
        acquired: 0,
        chessGained: 0,
        equipmentMerges: 0,
        equipmentUpgrades: 0,
        promotions: 0,
        sold: 0,
        spent: 0,
        refreshes: 0,
        manualRefreshes: 0,
    };
}

export interface PlayerState {
    readonly personalPool: PoolState<ChessDefinition>;
    readonly loadouts: ReadonlyMap<ChessDefinitionId, OperatorConfiguration>;
    readonly lifePoints: number;
    readonly eliminatedRound: number | null;
    readonly funds: number;
    readonly totalSpent: number;
    readonly nextRoundIncome: readonly Income[];
    readonly shop: ShopState;
    readonly inventory: InventoryState;
    readonly formation: FormationState;
    readonly strategy: StrategyState;
    readonly covenants: ReadonlyMap<Covenant, CovenantState>;
    readonly effects: readonly PlayerEffect[];
    readonly nextEffectId: number;
    readonly choices: readonly PersonalDecision[];
    readonly nextChoiceId: number;
    readonly roundStats: RoundStatistics;
    readonly rngState: Seed;
}

export interface SelectedPlayer {
    readonly personalPool: PoolDefinition<ChessDefinition>;
    readonly loadouts: ReadonlyMap<ChessDefinitionId, OperatorConfiguration>;
    readonly lifePoints: number;
    readonly strategy: StrategyDefinition;
}

export interface InitialPlayer extends SelectedPlayer {
    readonly funds: number;
    readonly shop: InitialShop;
}
