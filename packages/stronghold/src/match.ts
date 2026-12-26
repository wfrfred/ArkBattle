import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { int, normalizeSeed, type Seed } from "arkbattle/core/common/rng.js";
import type { SharedSelection } from "./choice.js";
import type { Covenant } from "./covenant/covenant.js";
import type { Encounter, MatchPhase } from "./phase.js";
import {
    createPlayerState,
    type InitialPlayer,
    type PlayerIndex,
    type PlayerState,
} from "./player.js";

export interface RoundDefinition {
    readonly specialPreparation: boolean;
    readonly bossId: string | null;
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
}

export interface MatchState {
    readonly definition: MatchDefinition;
    readonly players: readonly PlayerState[];
    readonly round: number;
    readonly phase: MatchPhase;
    readonly seed: Seed;
}

export interface MatchInput {
    readonly definition: MatchDefinition;
    readonly players: readonly InitialPlayer[];
    readonly encounter: Encounter;
    readonly selection: SharedSelection | null;
    readonly seed: Seed;
}

export function createMatchState(input: MatchInput): MatchState {
    const { definition, players, encounter, selection } = input;
    const first = definition.rounds[0];
    if (first === undefined || players.length === 0) {
        throw new RangeError("a match requires a first round and at least one player");
    }
    if (first.specialPreparation !== (selection !== null)) {
        throw new RangeError("opening selection must match the first round's preparation");
    }

    assertNonnegativeSafeInteger(definition.benchSize, "bench size");
    assertNonnegativeSafeInteger(definition.equipmentSlots, "equipment slots");
    assertNonnegativeSafeInteger(definition.initialDeploymentLimit, "initial deployment limit");

    const seed = normalizeSeed(input.seed);
    const firstPlayerSeed = int(seed, 2 ** 32).value;

    return {
        definition,
        players: players.map((player, index) =>
            createPlayerState(definition, player, (firstPlayerSeed + index) >>> 0),
        ),
        round: 1,
        phase:
            selection === null
                ? { type: "PREPARATION", encounter, ready: new Set() }
                : { type: "SPECIAL_PREPARATION", encounter, selection },
        seed,
    };
}

export function preparingPlayer(match: MatchState, index: PlayerIndex): PlayerState | undefined {
    if (
        !Number.isSafeInteger(index) ||
        index < 0 ||
        match.phase.type !== "PREPARATION" ||
        match.phase.ready.has(index)
    ) {
        return undefined;
    }

    const player = match.players[index];
    return player?.eliminatedRound === null ? player : undefined;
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
