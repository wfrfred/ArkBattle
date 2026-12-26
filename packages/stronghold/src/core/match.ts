import type { Seed } from "arkbattle/core/common/rng.js";
import type { BattleRules, VersionSet } from "./battle/index.js";
import type { SharedSelection } from "./decision.js";
import type { Covenant, CovenantDefinition } from "./covenant/index.js";
import type { Recipe } from "./equipment/index.js";
import type { BoardDefinition } from "./formation/index.js";
import type { Encounter, MatchPhase } from "./phase.js";
import type { PlayerIndex, PlayerState } from "./player.js";
import type { ShopDefinition } from "./shop/index.js";

export interface RoundDefinition {
    readonly specialPreparation: boolean;
    readonly bossId: string | null;
    readonly hidden?: boolean;
    readonly stageId?: string;
    readonly income?: number;
    readonly encounter?: Encounter;
    readonly selection?: SharedSelection;
}

export interface MatchDefinition {
    readonly modeId: string;
    readonly stageId: string;
    readonly rounds: readonly RoundDefinition[];
    readonly enemyTypes: readonly string[];
    readonly covenants: ReadonlySet<Covenant>;
    readonly benchSize: number;
    readonly equipmentSlots: number;
    readonly initialDeploymentLimit: number;
    readonly board?: BoardDefinition;
    readonly shop?: ShopDefinition;
    readonly recipes?: readonly Recipe[];
    readonly covenantDefinitions?: readonly CovenantDefinition[];
    readonly battle?: BattleRules;
    readonly versions: VersionSet;
    readonly matchId: string;
}

export interface MatchState {
    readonly definition: MatchDefinition;
    readonly players: readonly PlayerState[];
    readonly round: number;
    readonly phase: MatchPhase;
    readonly seed: Seed;
}

export function activePlayers(match: MatchState): readonly PlayerIndex[] {
    return match.players.flatMap((player, index) =>
        player.eliminatedRound === null ? [index] : [],
    );
}

export function preparingPlayer(match: MatchState, index: PlayerIndex): PlayerState | undefined {
    if (
        !Number.isSafeInteger(index) ||
        index < 0 ||
        match.phase.type !== "PREPARATION" ||
        match.phase.closing ||
        match.phase.ready.has(index)
    ) {
        return undefined;
    }

    const player = match.players[index];
    return player?.eliminatedRound === null ? player : undefined;
}

export function editablePlayer(match: MatchState, index: PlayerIndex): PlayerState | undefined {
    const player = preparingPlayer(match, index);
    return player?.choices.length === 0 ? player : undefined;
}

export function updatePlayer(
    match: MatchState,
    index: PlayerIndex,
    change: (player: PlayerState) => PlayerState,
): MatchState {
    const current = match.players[index];
    if (current === undefined) {
        throw new RangeError(`unknown player index ${index}`);
    }
    const next = change(current);
    if (next === current) {
        return match;
    }
    const players = match.players.slice();
    players[index] = next;
    return { ...match, players };
}
