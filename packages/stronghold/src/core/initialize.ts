import {
    assert,
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "arkbattle/core/common/assert.js";
import { Hooks } from "arkbattle/core/common/hook.js";
import { int, normalizeSeed, type Seed } from "arkbattle/core/common/rng.js";
import { createRef } from "./ref.js";
import * as economy from "./economy.js";
import * as board from "./board/board.js";
import * as chess from "./chess/chess.js";
import * as equipment from "./equipment/equipment.js";
import { initialCommand } from "./command.js";
import { assertCovenants } from "./covenant/covenant.js";
import type { MatchDefinition, MatchState } from "./match.js";
import {
    getPlayer,
    playerIndex,
    type PlayerIndex,
    type PlayerState,
    type PreparedOperator,
    type SelectedPlayer,
} from "./player.js";
import { initialize as initializePool } from "./pool/pool.js";
import { enterPreparation, preparationPhase } from "./round/operations.js";
import { initialize as initializeShop } from "./shop/shop.js";

export interface StartInput {
    readonly matchId: string;
    readonly definition: MatchDefinition;
    readonly players: readonly SelectedPlayer[];
    readonly seed: Seed;
}

function validateEquipment({ equipmentPool, recipes }: MatchDefinition): void {
    const ids = new Set<string>();

    for (const item of equipmentPool.keys()) {
        assertPositiveSafeInteger(item.tier, "equipment tier");

        for (const form of [item.normal, item.golden]) {
            if (form === null) {
                continue;
            }
            if (!form.id || ids.has(form.id)) {
                throw new RangeError("equipment forms require unique nonempty ids");
            }

            ids.add(form.id);
        }
    }
    for (const {
        materials: [a, b],
    } of recipes) {
        if (a === b) {
            throw new RangeError("a recipe requires two distinct equipment types");
        }
    }
}

function createPlayerState(
    definition: MatchDefinition,
    { lifePoints, strategy, personalPool, loadouts }: SelectedPlayer,
    index: PlayerIndex,
    rngState: Seed,
): PlayerState {
    assertPositiveSafeInteger(lifePoints, "initial life points");

    for (const chess of personalPool.keys()) {
        if (definition.operatorPool.has(chess)) {
            throw new RangeError("shared and personal operator pools must be disjoint");
        }
    }

    const formIds = new Set<string>();
    const operators = new Map<chess.FormDefinition, PreparedOperator>();

    for (const pool of [definition.operatorPool, personalPool]) {
        for (const chess of pool.keys()) {
            assertPositiveSafeInteger(chess.tier, "operator tier");

            const loadout = loadouts.get(chess);

            for (const key of ["NORMAL", "GOLDEN"] as const) {
                const form = chess.forms[key];
                if (!form.id || formIds.has(form.id)) {
                    throw new RangeError("operator forms require unique nonempty ids");
                }

                formIds.add(form.id);

                if (!loadout?.forms[key]) {
                    throw new RangeError("missing operator configuration for " + form.id);
                }

                const configuration = loadout.forms[key];
                operators.set(form, {
                    operatorId: loadout.operatorId,
                    configuration,
                    resolved: definition.resolveOperator(loadout.operatorId, configuration),
                });

                assertNonnegativeSafeInteger(form.equipmentSlots, "equipment slots");
                assertNonnegativeSafeInteger(form.sellPrice, "sell price");
                const summons = new Set<string>();

                for (const summon of form.summons) {
                    assert(!summons.has(summon.id), "duplicate summon type", RangeError);
                    summons.add(summon.id);
                    assertNonnegativeSafeInteger(summon.limit, "summon limit");
                }
            }
        }
    }

    let self: PlayerState = {
        ref: createRef<PlayerState>({ index }, getPlayer),
        personalPool: initializePool(personalPool),
        operators,
        lifePoints,
        eliminatedRound: null,
        hooks: Hooks.empty(),
        economy: economy.initialize(),
        shop: initializeShop(definition.shop),
        board: board.initialize(definition.board),
        chess: chess.initialize(),
        equipment: equipment.initialize(),
        strategy: {
            definition: strategy,
            command: strategy.initialCommand && initialCommand(strategy.initialCommand, 0),
        },
        covenants: new Map(),
        effects: [],
        nextEffectId: 0,
        choices: [],
        nextChoiceId: 0,
        rngState,
    };

    if (strategy.initialize) {
        self = strategy.initialize(self);
    }
    for (const covenant of definition.covenants) {
        if (covenant.initialize) {
            self = covenant.initialize(self);
        }
    }

    return self;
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

export function startMatch({
    matchId,
    definition,
    players,
    seed: inputSeed,
}: StartInput): MatchState {
    const first = definition.rounds[0];
    if (!first || players.length === 0) {
        throw new RangeError("a match requires a first round and at least one player");
    }

    validateEquipment(definition);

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
    const seats = Array.from(players, (player, index) => {
        assert(player, "a match requires every seat to be filled", RangeError);

        return createPlayerState(
            definition,
            player,
            playerIndex(index),
            (firstPlayerSeed + index) >>> 0,
        );
    });

    return enterPreparation({
        matchId,
        definition,
        players: seats,
        operatorPool: initializePool(definition.operatorPool),
        equipmentPool: initializePool(definition.equipmentPool),
        round: 1,
        phase: preparationPhase(first, seats),
        seed,
    });
}
