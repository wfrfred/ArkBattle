import assert from "node:assert/strict";
import { test } from "node:test";
import { applyInput, finishSpecialPreparation, startMatch } from "arkbattle-stronghold";
import { credit, ref, setIncomeContribution } from "arkbattle-stronghold/core";
import { matchDefinition, pool } from "./helpers.js";

const player = {
    personalPool: pool([]),
    loadouts: new Map(),
    lifePoints: 10,
    strategy: { id: "standard", initialCommand: null },
};

const input = {
    matchId: "test",
    definition: matchDefinition({ rounds: [{ income: 4 }] }),
    players: [player, { ...player, lifePoints: 12 }],
    seed: 37,
};

test("opening preparation keeps seat order and separates the three capacity limits", () => {
    const match = startMatch(input);
    assert.equal(match.round, 1);
    assert.equal(match.phase.type, "PREPARATION");
    assert.deepEqual(
        match.players.map((self) => self.lifePoints),
        [10, 12],
    );
    assert.notEqual(match.players[0].rngState, match.players[1].rngState);

    const { formation, inventory } = match.players[0];
    assert.equal(formation.bench.length, 10);
    assert.equal(inventory.equipment.length, 5);
    assert.equal(formation.deploymentLimit, 8);
});

test("a shared turn leaves an affordable answer for every remaining seat", () => {
    const selection = {
        id: "equipment",
        options: ["free", "paid"].map((id, price) => ({
            id,
            price,
            result: { type: "REWARD", reward: { type: "FUNDS", amount: 2 } },
        })),
        queue: [1, 0],
        waitForPersonalChoice: false,
    };
    const definition = matchDefinition({ rounds: [{ specialPreparation: { selection } }] });
    const strategy = {
        ...player.strategy,
        initialize: (self) =>
            setIncomeContribution(self, { id: "standard", group: null, value: () => 1 }),
    };
    const match = startMatch({ ...input, definition, players: [player, { ...player, strategy }] });
    assert.equal(
        applyInput(match, match.players[1].ref, {
            type: "SELECT_SHARED",
            round: 1,
            option: "free",
        }),
        match,
    );
    const next = finishSpecialPreparation(match, 1, "TIMEOUT");
    assert.deepEqual(
        next.phase.encounter.selections.map((s) => s.option),
        ["paid", "free"],
    );
});

test("a player reference follows a seat across versions of its own match only", () => {
    const match = startMatch(input);
    const player = ref(match.players[0]);
    const next = credit(match, player, 2);

    assert.equal(player.get(match).economy.funds, 4);
    assert.equal(player.get(next).economy.funds, 6);
    assert.equal(player.get(startMatch(input)), undefined);
});
