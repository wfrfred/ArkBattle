import assert from "node:assert/strict";
import { test } from "node:test";
import { createMatchState, finishSpecialPreparation, selectShared } from "arkbattle-stronghold";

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
        matchId: "test",
        versions: { rules: "1", battle: "1" },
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
        closing: false,
        ready: new Set(),
    });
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
    const definition = {
        ...input.definition,
        rounds: [{ specialPreparation: true, bossId: null }],
    };
    const selection = {
        id: "equipment",
        options: ["free", "paid"].map((id, price) => ({
            id,
            price,
            result: { type: "REWARD", reward: { type: "FUNDS", amount: 2 } },
        })),
        queue: [1, 0],
        currentIndex: 0,
        waitForPersonalChoice: false,
    };
    const players = [
        { ...player, funds: 0 },
        { ...player, funds: 1 },
    ];
    const match = createMatchState({ ...input, definition, players, selection });
    assert.equal(selectShared(match, 1, "equipment", "free"), match);
    const next = finishSpecialPreparation(match, 1, "TIMEOUT");
    assert.deepEqual(
        next.phase.encounter.selections.map((s) => s.option),
        ["paid", "free"],
    );
    assert.equal(createMatchState({ ...input, definition }).phase.type, "SPECIAL_PREPARATION");
    assert.throws(() => createMatchState({ ...input, selection }), RangeError);
});
