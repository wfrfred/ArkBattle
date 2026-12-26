import {
    assert,
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "arkbattle/core/common/assert.js";
import { int, normalizeSeed, type Seed } from "arkbattle/core/common/rng.js";
import { initialCommand } from "./command.js";
import type { SharedSelection } from "./decision.js";
import { emptyFormation } from "./formation/formation.js";
import type { MatchDefinition, MatchState } from "./match.js";
import type { Encounter } from "./phase.js";
import {
    emptyStatistics,
    type InitialPlayer,
    type PlayerState,
    type SelectedPlayer,
} from "./player.js";
import { enterPreparation, preparationPhase } from "./round.js";
import { assertCompletable } from "./selection.js";
import { initializeShop, openingShop } from "./shop/shop.js";

export interface MatchInput {
    readonly definition: MatchDefinition;
    readonly players: readonly InitialPlayer[];
    readonly encounter: Encounter;
    readonly selection: SharedSelection | null;
    readonly seed: Seed;
}

export interface StartInput {
    readonly definition: MatchDefinition;
    readonly players: readonly SelectedPlayer[];
    readonly seed: Seed;
}

function createPlayerState(
    definition: MatchDefinition,
    initial: InitialPlayer,
    rngState: Seed,
): PlayerState {
    assertPositiveSafeInteger(initial.lifePoints, "initial life points");
    assertNonnegativeSafeInteger(initial.funds, "initial funds");
    return {
        roster: initial.roster,
        lifePoints: initial.lifePoints,
        eliminatedRound: null,
        funds: initial.funds,
        totalSpent: 0,
        nextRoundIncome: [],
        shop: initializeShop(initial.shop),
        inventory: {
            chess: new Map(),
            equipment: new Array<null>(definition.equipmentSlots).fill(null),
            acquiring: new Set(),
            pending: [],
            nextChessId: 0,
            nextEquipmentId: 0,
        },
        formation: emptyFormation(definition.benchSize, definition.initialDeploymentLimit),
        strategy: {
            definition: initial.strategy,
            command: initial.strategy.command && initialCommand(initial.strategy.command),
        },
        covenants: new Map(),
        effects: [],
        nextEffectId: 0,
        choices: [],
        nextChoiceId: 0,
        roundStats: emptyStatistics(),
        rngState,
    };
}

function initialize(input: MatchInput): MatchState {
    const { definition, players, encounter, selection } = input;
    const first = definition.rounds[0];
    if (!first || !players.length) {
        throw new RangeError("a match requires a first round and at least one player");
    }
    assertNonnegativeSafeInteger(definition.equipmentSlots, "equipment slots");
    if (definition.board) {
        assertPositiveSafeInteger(definition.board.rows, "board rows");
        assertPositiveSafeInteger(definition.board.columns, "board columns");
    }
    for (const round of definition.rounds) {
        assertNonnegativeSafeInteger(round.income ?? 0, "round income");
    }
    assert(definition.versions, "missing rule and battle versions", RangeError);
    if (
        ![definition.matchId, definition.versions.rules, definition.versions.battle].every(
            (value) => typeof value === "string" && value.length > 0,
        )
    ) {
        throw new RangeError("a match needs an identity and the rules and battle versions");
    }
    const ids = definition.covenantDefinitions?.map((item) => item.id) ?? [];
    if (new Set(ids).size !== ids.length) {
        throw new RangeError("duplicate covenant definition");
    }
    const seed = normalizeSeed(input.seed);
    const firstPlayerSeed = int(seed, 2 ** 32).value;
    const seats = players.map((player, index) =>
        createPlayerState(definition, player, (firstPlayerSeed + index) >>> 0),
    );
    return {
        definition,
        players: seats,
        round: 1,
        phase: preparationPhase(first, seats, encounter, selection),
        seed,
    };
}

export function createMatchState(input: MatchInput): MatchState {
    const match = initialize(input);
    assertCompletable(match);
    return match;
}

export function startMatch({ definition, players, seed }: StartInput): MatchState {
    const shop = openingShop(definition.shop ?? {});
    const first = definition.rounds[0];
    const match = initialize({
        definition,
        seed,
        players: players.map((player) => ({ ...player, funds: 0, shop })),
        encounter: first?.encounter ?? { enemies: new Map() },
        selection: first?.selection ?? null,
    });
    return enterPreparation(match);
}
