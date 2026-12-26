import assert from "node:assert/strict";
import { test } from "node:test";
import { next } from "arkbattle/core/common/rng.js";
import { createMatchState } from "arkbattle-stronghold";
import { updatePlayer } from "../dist/match.js";

const player = {
    roster: new Map(),
    lifePoints: 10,
    funds: 4,
    shop: {
        level: 1,
        upgradePrice: 5,
        refreshPrice: 1,
        freeRefreshes: 0,
        specialRefreshes: 0,
        slots: [],
    },
    strategy: { id: "standard", command: null },
};

const input = {
    definition: {
        modeId: "mode_multi_abyss",
        stageId: "test",
        rounds: [{ specialPreparation: false, bossId: null }],
        enemyTypes: [],
        covenants: new Set(),
        benchSize: 10,
        equipmentSlots: 5,
        initialDeploymentLimit: 8,
    },
    players: [player, { ...player, lifePoints: 12 }],
    encounter: { enemies: new Map() },
    selection: null,
    seed: 37,
};

test("opening preparation keeps seat order and separates the three capacity limits", () => {
    const match = createMatchState(input);
    assert.equal(match.round, 1);
    assert.deepEqual(match.phase, {
        type: "PREPARATION",
        encounter: input.encounter,
        ready: new Set(),
    });
    assert.deepEqual(
        match.players.map((self) => self.lifePoints),
        [10, 12],
    );

    const { formation, inventory } = match.players[0];
    assert.equal(formation.bench.length, 10);
    assert.equal(inventory.equipment.length, 5);
    assert.equal(formation.deploymentLimit, 8);
});

test("opening a shared selection preserves its queue before players can ready up", () => {
    const definition = {
        ...input.definition,
        rounds: [{ specialPreparation: true, bossId: null }],
    };
    const selection = {
        id: "equipment",
        options: [{ id: "item", price: 0 }],
        queue: [1, 0],
        currentIndex: 0,
    };
    const match = createMatchState({ ...input, definition, selection });
    assert.deepEqual(match.phase, {
        type: "SPECIAL_PREPARATION",
        encounter: input.encounter,
        selection,
    });
    assert.throws(() => createMatchState({ ...input, definition }), RangeError);
});

test("a personal draw leaves other seats and the original match replayable", () => {
    const match = createMatchState(input);
    const [first, second] = match.players;
    assert.notEqual(first.rngState, second.rngState);

    const draw = (self) => ({ ...self, rngState: next(self.rngState).state });
    const after = updatePlayer(match, 0, draw);
    assert.notEqual(after.players[0].rngState, first.rngState);
    assert.equal(after.players[1], second);
    assert.equal(after.seed, input.seed);
    assert.deepEqual(match, createMatchState(input));
    assert.deepEqual(after, updatePlayer(createMatchState(input), 0, draw));
    assert.equal(
        updatePlayer(after, 0, (self) => self),
        after,
    );
});
