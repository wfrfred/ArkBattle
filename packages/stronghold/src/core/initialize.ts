import {
    assert,
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "arkbattle/core/common/assert.js";
import { int, normalizeSeed, type Seed } from "arkbattle/core/common/rng.js";
import type { ChessDefinition } from "./chess/chess.js";
import { initialCommand } from "./command.js";
import { assertCovenants } from "./covenant/covenant.js";
import { emptyFormation } from "./formation/formation.js";
import { activePlayers, type MatchDefinition, type MatchState } from "./match.js";
import {
    emptyStatistics,
    type InitialPlayer,
    type PlayerState,
    type SelectedPlayer,
} from "./player.js";
import { initialize as initializePool, type Definition as PoolDefinition } from "./pool/pool.js";
import { enterPreparation, preparationPhase } from "./round.js";
import { assertCompletable } from "./decision/eligibility.js";
import { initializeShop, openingShop, registeredProduct } from "./shop/shop.js";

export interface StartInput {
    readonly matchId: string;
    readonly definition: MatchDefinition;
    readonly players: readonly SelectedPlayer[];
    readonly seed: Seed;
}

export interface MatchInput extends Omit<StartInput, "players"> {
    readonly initialPlayers: readonly InitialPlayer[];
}

function operatorPool(definition: PoolDefinition<ChessDefinition>) {
    for (const [id, { definition: chess }] of definition.entries) {
        if (
            chess.isGolden ||
            id !== chess.normalId ||
            (chess.promotion && chess.promotion.target.normalId !== id)
        ) {
            throw new RangeError(
                "an operator pool requires normal forms with a common promotion identity",
            );
        }
    }

    return initializePool(definition);
}

function createPlayerState(
    definition: MatchDefinition,
    initial: InitialPlayer,
    rngState: Seed,
): PlayerState {
    assertPositiveSafeInteger(initial.lifePoints, "initial life points");
    assertNonnegativeSafeInteger(initial.funds, "initial funds");
    const { strategy, personalPool, loadouts } = initial;

    for (const id of personalPool.entries.keys()) {
        if (definition.operatorPool.entries.has(id)) {
            throw new RangeError("shared and personal operator pools must be disjoint");
        }
    }

    for (const pool of [definition.operatorPool, personalPool]) {
        for (const { definition: chess } of pool.entries.values()) {
            if (
                !loadouts.has(chess.id) ||
                (chess.promotion && !loadouts.has(chess.promotion.target.id))
            ) {
                throw new RangeError("missing operator configuration for " + chess.id);
            }
        }
    }

    return {
        personalPool: operatorPool(personalPool),
        loadouts,
        lifePoints: initial.lifePoints,
        eliminatedRound: null,
        funds: initial.funds,
        totalSpent: 0,
        nextRoundIncome: [],
        shop: initializeShop(initial.shop, definition.shop),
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
            definition: strategy,
            command: strategy.initialCommand && initialCommand(strategy.initialCommand, 0),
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

function validateRounds({ rounds, battle }: MatchDefinition): void {
    if (battle.assistStageId !== null && !battle.assistStageId) {
        throw new RangeError("an assist battle needs a stage");
    }
    for (const [index, round] of rounds.entries()) {
        assertNonnegativeSafeInteger(round.income, "round income");
        assert(round.stageId.length > 0, "a round requires a stage", RangeError);

        const { boss } = round;
        if (boss === null) {
            continue;
        }

        assert(boss.id.length > 0, "a boss requires an identity", RangeError);

        if (boss.type === "HIDDEN" && rounds[index - 1]?.boss?.type !== "FINAL") {
            throw new RangeError("a hidden boss requires a preceding final boss");
        }
        if (index < rounds.length - 1 && rounds[index + 1]!.boss?.type !== "HIDDEN") {
            throw new RangeError("only a hidden boss can follow the final boss");
        }
    }
}

function initialize({
    matchId,
    definition,
    initialPlayers,
    seed: inputSeed,
}: MatchInput): MatchState {
    const first = definition.rounds[0];
    if (!first || initialPlayers.length === 0) {
        throw new RangeError("a match requires a first round and at least one player");
    }

    assertNonnegativeSafeInteger(definition.equipmentSlots, "equipment slots");
    assertPositiveSafeInteger(definition.board.rows, "board rows");
    assertPositiveSafeInteger(definition.board.columns, "board columns");

    for (const {
        materials: [a, b],
    } of definition.recipes) {
        if (a === b) {
            throw new RangeError("a recipe requires two distinct equipment types");
        }
    }

    const { versions } = definition;
    assert(versions, "a match requires version identities", RangeError);

    if (
        ![matchId, versions.rules, versions.battle].every(
            (value) => typeof value === "string" && value.length > 0,
        )
    ) {
        throw new RangeError("a match needs an identity and the rules and battle versions");
    }

    assertNonnegativeSafeInteger(definition.promotionOptions, "promotion options");
    validateRounds(definition);
    assertCovenants(definition.covenants);
    const seed = normalizeSeed(inputSeed);
    const firstPlayerSeed = int(seed, 2 ** 32).value;
    const seats = Array.from(initialPlayers, (player, index) => {
        assert(player, "a match requires every seat to be filled", RangeError);

        return createPlayerState(definition, player, (firstPlayerSeed + index) >>> 0);
    });

    const match: MatchState = {
        matchId,
        definition,
        players: seats,
        operatorPool: operatorPool(definition.operatorPool),
        equipmentPool: initializePool(definition.equipmentPool),
        round: 1,
        phase: preparationPhase(first, seats),
        seed,
    };

    for (const player of activePlayers(match)) {
        const { operators, equipment } = match.players[player]!.shop;

        for (const offer of [...operators, ...equipment]) {
            if (offer && !registeredProduct(match, player, offer.product)) {
                throw new RangeError("initial offer has no corresponding pool entry or loadout");
            }
        }
    }

    return match;
}

export function createMatchState(input: MatchInput): MatchState {
    const match = initialize(input);
    assertCompletable(match);

    return match;
}

export function startMatch(input: StartInput): MatchState {
    const { shop } = input.definition;
    const opening = openingShop(shop);

    return enterPreparation(
        initialize({
            ...input,
            initialPlayers: input.players.map((player) => ({ ...player, funds: 0, shop: opening })),
        }),
    );
}
