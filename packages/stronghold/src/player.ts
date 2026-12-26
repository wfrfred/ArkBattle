import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import type { Seed } from "arkbattle/core/common/rng.js";
import type { InventoryState, PlayerRoster } from "./chess/chess.js";
import type { PersonalChoice } from "./choice.js";
import type { Covenant, CovenantState } from "./covenant/covenant.js";
import type { Equipment } from "./equipment/equipment.js";
import type { FormationState } from "./formation.js";
import type { MatchDefinition, MatchState } from "./match.js";
import type { ShopState } from "./shop/shop.js";

export type PlayerIndex = number;

export interface Income {
    readonly source: string;
    readonly amount: number;
}

export interface StrategyState {
    readonly id: string;
    readonly command: {
        readonly id: string;
        readonly level: number;
        readonly cost: number;
        readonly remainingUses: number;
        readonly availableRound: number;
    } | null;
    readonly onEquipmentMerged?: (player: PlayerState, product: Equipment) => PlayerState;
}

export interface PlayerEffect {
    readonly preparationStarted?: (match: MatchState, player: PlayerIndex) => MatchState;
}

export interface RoundStatistics {
    readonly purchases: number;
    readonly acquired: number;
    readonly equipmentMerges: number;
    readonly spent: number;
    readonly refreshes: number;
}

export interface PlayerState {
    readonly roster: PlayerRoster;
    readonly lifePoints: number;
    readonly eliminatedRound: number | null;
    readonly funds: number;
    readonly nextRoundIncome: readonly Income[];
    readonly shop: ShopState;
    readonly inventory: InventoryState;
    readonly formation: FormationState;
    readonly strategy: StrategyState;
    readonly covenants: ReadonlyMap<Covenant, CovenantState>;
    readonly effects: readonly PlayerEffect[];
    readonly choices: readonly PersonalChoice[];
    readonly roundStats: RoundStatistics;
    readonly rngState: Seed;
}

export type InitialPlayer = Pick<
    PlayerState,
    "roster" | "lifePoints" | "funds" | "shop" | "strategy"
>;

export function createPlayerState(
    definition: MatchDefinition,
    initial: InitialPlayer,
    rngState: Seed,
): PlayerState {
    assertNonnegativeSafeInteger(initial.lifePoints, "initial life points");
    assertNonnegativeSafeInteger(initial.funds, "initial funds");

    return {
        roster: initial.roster,
        lifePoints: initial.lifePoints,
        eliminatedRound: null,
        funds: initial.funds,
        nextRoundIncome: [],
        shop: initial.shop,
        inventory: {
            chess: new Map(),
            equipment: new Array<null>(definition.equipmentSlots).fill(null),
            pending: [],
            nextChessId: 0,
            nextEquipmentId: 0,
        },
        formation: {
            bench: new Array<null>(definition.benchSize).fill(null),
            placements: [],
            deploymentLimit: definition.initialDeploymentLimit,
        },
        strategy: initial.strategy,
        covenants: new Map(),
        effects: [],
        choices: [],
        roundStats: { purchases: 0, acquired: 0, equipmentMerges: 0, spent: 0, refreshes: 0 },
        rngState,
    };
}
