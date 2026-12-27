import type { Seed } from "arkbattle/core/common/rng.js";
import type { BattleRules, BossDefinition, VersionSet } from "./battle/index.js";
import type { SharedSelectionInput } from "./decision/decision.js";
import type { CovenantDefinition } from "./covenant/index.js";
import type { ChessDefinition } from "./chess/chess.js";
import type { EquipmentDefinition, Recipe } from "./equipment/index.js";
import type { BoardDefinition } from "./formation/index.js";
import type { Encounter, MatchPhase } from "./phase.js";
import type { PlayerIndex, PlayerState } from "./player.js";
import type { PoolDefinition, PoolState } from "./pool/index.js";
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

export function activePlayers(match: MatchState): readonly PlayerIndex[] {
    return match.players.flatMap((player, index) =>
        player.eliminatedRound === null ? [index as PlayerIndex] : [],
    );
}

export function activePlayer(match: MatchState, index: PlayerIndex): PlayerState | undefined {
    const player = Number.isSafeInteger(index) && index >= 0 ? match.players[index] : undefined;

    return player?.eliminatedRound === null ? player : undefined;
}

export function preparingPlayer(match: MatchState, index: PlayerIndex): PlayerState | undefined {
    if (match.phase.type !== "PREPARATION" || match.phase.closing || match.phase.ready.has(index)) {
        return undefined;
    }

    return activePlayer(match, index);
}

export function editablePlayer(match: MatchState, index: PlayerIndex): PlayerState | undefined {
    const player = preparingPlayer(match, index);

    return player?.choices.length === 0 ? player : undefined;
}

export function requirePlayer(match: MatchState, index: PlayerIndex): PlayerState {
    const player = match.players[index];
    if (!Number.isSafeInteger(index) || !player) {
        throw new RangeError(`unknown player index ${index}`);
    }

    return player;
}

export function updatePlayer(
    match: MatchState,
    index: PlayerIndex,
    change: (player: PlayerState) => PlayerState,
): MatchState {
    const current = requirePlayer(match, index);
    const next = change(current);
    if (next === current) {
        return match;
    }

    const players = match.players.slice();
    players[index] = next;

    return { ...match, players };
}
