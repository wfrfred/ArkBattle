import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import type { Hooks } from "arkbattle/core/common/hook.js";
import type { Identified, Ref } from "./ref.js";
import type { State as EconomyState } from "./economy.js";
import type { MatchState } from "./match.js";
import type { Seed } from "arkbattle/core/common/rng.js";
import type {
    OperatorConfiguration,
    ResolvedOperator,
} from "arkbattle/content/operators/resolver.js";
import type { ChessDefinition, Form, FormDefinition, State as ChessState } from "./chess/chess.js";
import type { State as BoardState } from "./board/board.js";
import type { State as EquipmentState } from "./equipment/equipment.js";
import type { PersonalDecision } from "./decision/decision.js";
import type { Covenant, CovenantState } from "./covenant/index.js";
import type { PlayerEffect } from "./effects.js";
import type { Definition as PoolDefinition, State as PoolState } from "./pool/pool.js";
import type * as shop from "./shop/index.js";
import type { StrategyDefinition, StrategyState } from "./strategy.js";

export type PlayerIndex = number & { readonly player: unique symbol };

export function playerIndex(index: number): PlayerIndex {
    assertNonnegativeSafeInteger(index, "player index");

    return index as PlayerIndex;
}

export interface OperatorLoadout {
    readonly operatorId: string;
    readonly forms: Readonly<Record<Form, OperatorConfiguration>>;
}

export interface PreparedOperator {
    readonly operatorId: string;
    readonly configuration: OperatorConfiguration;
    readonly resolved: ResolvedOperator;
}

export interface PlayerState extends Identified<{ readonly index: PlayerIndex }> {
    readonly personalPool: PoolState<ChessDefinition>;
    readonly operators: ReadonlyMap<FormDefinition, PreparedOperator>;
    readonly lifePoints: number;
    readonly eliminatedRound: number | null;
    readonly hooks: Hooks;
    readonly economy: EconomyState;
    readonly shop: shop.State;
    readonly board: BoardState;
    readonly chess: ChessState;
    readonly equipment: EquipmentState;
    readonly strategy: StrategyState;
    readonly covenants: ReadonlyMap<Covenant, CovenantState>;
    readonly effects: readonly PlayerEffect[];
    readonly nextEffectId: number;
    readonly choices: readonly PersonalDecision[];
    readonly nextChoiceId: number;
    readonly rngState: Seed;
}

export interface SelectedPlayer {
    readonly personalPool: PoolDefinition<ChessDefinition>;
    readonly loadouts: ReadonlyMap<ChessDefinition, OperatorLoadout>;
    readonly lifePoints: number;
    readonly strategy: StrategyDefinition;
}

export function getPlayer(this: object, match: MatchState): PlayerState | undefined {
    const reference = this as Ref<PlayerState>;
    const player = match.players[reference.index];

    return player?.ref === reference ? player : undefined;
}
