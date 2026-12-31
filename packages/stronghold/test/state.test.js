import assert from "node:assert/strict";
import { test } from "node:test";
import { applyInput, startMatch } from "arkbattle-stronghold";
import { credit, ref } from "arkbattle-stronghold/core";
import { equipment, normal, matchDefinition, operator, pool } from "./helpers.js";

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

    const { board } = match.players[0];
    assert.equal(board.bench.length, 10);
    assert.equal(board.backpack.length, 5);
    assert.equal(board.deploymentLimit, 8);
});

test("each player needs a loadout for every personal operator", () => {
    const personal = operator("personal");
    const selected = { ...player, personalPool: pool([personal]) };
    assert.throws(() => startMatch({ ...input, players: [player, selected] }), RangeError);
});

test("special preparation distributes free equipment in queue order without reusing a pick", () => {
    const items = [equipment("A"), equipment("B")];
    const selection = {
        id: "equipment",
        options: items.map((item) => ({
            id: item.normal.id,
            price: 0,
            result: { type: "REWARD", reward: { ...normal(item), source: "POOL" } },
        })),
        queue: [1, 0],
        waitForPersonalChoice: false,
    };
    const definition = matchDefinition({
        equipmentPool: pool(items),
        rounds: [{ specialPreparation: { selection } }],
    });
    const match = startMatch({ ...input, definition });
    const [first, second] = match.players.map((self) => self.ref);
    const pick = { type: "SELECT_SHARED", round: match.round, option: "A" };
    assert.equal(applyInput(match, first, pick), match);
    const next = applyInput(match, second, pick);
    assert.equal(applyInput(next, first, pick), next);
    const done = applyInput(next, first, { ...pick, option: "B" });
    assert.equal(second.get(done).board.backpack[0].get(done).definition, items[0]);
    assert.equal(first.get(done).board.backpack[0].get(done).definition, items[1]);
});

test("a player reference follows a seat across versions of its own match only", () => {
    const match = startMatch(input);
    const player = ref(match.players[0]);
    const next = credit(match, player, 2);

    assert.equal(player.get(match).economy.funds, 4);
    assert.equal(player.get(next).economy.funds, 6);
    assert.equal(player.get(startMatch(input)), undefined);
});
