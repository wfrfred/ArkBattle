import type { Seed } from "arkbattle/core/common/rng.js";
import type { BattleRules, BossDefinition, VersionSet } from "./battle/index.js";
import type { SharedSelectionInput } from "./decision/decision.js";
import type { CovenantDefinition } from "./covenant/index.js";
import type { ChessDefinition } from "./chess/chess.js";
import type { EquipmentDefinition, Recipe } from "./equipment/index.js";
import type { BoardDefinition } from "./formation/index.js";
import type { Encounter, MatchPhase } from "./phase.js";
import type { Ref } from "./common/ref.js";
import type { PlayerState } from "./player.js";
import type { Definition as PoolDefinition, State as PoolState } from "./pool/pool.js";
import type { ShopDefinition } from "./shop/index.js";

export interface RoundDefinition {
    readonly stageId: string;
    readonly income: number;
    readonly enemies: Encounter["enemies"];
    readonly specialPreparation: { readonly selection: SharedSelectionInput | null } | null;
    readonly boss: BossDefinition | null;
}

export interface MatchDefinition {
    readonly modeId: string;
    readonly versions: VersionSet;
    readonly rounds: readonly RoundDefinition[];
    readonly benchSize: number;
    readonly equipmentSlots: number;
    readonly initialDeploymentLimit: number;
    readonly board: BoardDefinition;
    readonly shop: ShopDefinition;
    readonly operatorPool: PoolDefinition<ChessDefinition>;
    readonly equipmentPool: PoolDefinition<EquipmentDefinition>;
    readonly promotionOptions: number;
    readonly recipes: readonly Recipe[];
    readonly covenants: readonly CovenantDefinition[];
    readonly battle: BattleRules;
}

export interface MatchState {
    readonly matchId: string;
    readonly definition: MatchDefinition;
    readonly players: readonly PlayerState[];
    readonly operatorPool: PoolState<ChessDefinition>;
    readonly equipmentPool: PoolState<EquipmentDefinition>;
    readonly round: number;
    readonly phase: MatchPhase;
    readonly seed: Seed;
}

export interface Result<T> {
    readonly state: MatchState;
    readonly value: T;
}

export function activePlayers(match: MatchState): readonly Ref<PlayerState>[] {
    return match.players.flatMap((player) => (player.eliminatedRound === null ? [player.ref] : []));
}

export function activePlayer(
    match: MatchState,
    reference: Ref<PlayerState>,
): PlayerState | undefined {
    const player = reference.get(match);

    return player?.eliminatedRound === null ? player : undefined;
}

export function preparingPlayer(
    match: MatchState,
    player: Ref<PlayerState>,
): PlayerState | undefined {
    if (
        match.phase.type !== "PREPARATION" ||
        match.phase.closing ||
        match.phase.ready.has(player)
    ) {
        return undefined;
    }

    return activePlayer(match, player);
}

export function editablePlayer(
    match: MatchState,
    player: Ref<PlayerState>,
): PlayerState | undefined {
    const self = preparingPlayer(match, player);

    return self?.choices.length === 0 ? self : undefined;
}
