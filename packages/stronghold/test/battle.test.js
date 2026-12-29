// Contract: ../README.md#回合与战果
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyInput } from "arkbattle-stronghold";
import {
    acquireChess,
    acquireEquipment,
    battleSettled,
    equip,
    grantLayers,
    lockFormation,
    pool,
    setIncomeContribution,
    settleBatch,
} from "arkbattle-stronghold/core";
import {
    buy,
    configuration,
    equipment,
    makeMatch,
    slot,
    operator,
    pool as makePool,
    victory,
    normal,
    notify,
} from "./helpers.js";

const permanent = { kind: "permanent", allowInactive: false, budget: null };

function lock(match) {
    return lockFormation(match, match.round, "TIMEOUT");
}

function leak(battle, index, lifeLoss) {
    battle.players[0].perfect = false;
    battle.enemies[index] = { id: battle.enemies[index].id, type: "LEAKED", lifeLoss };
}

test("only perfect seats defend leaked spawns and every seat sees both outcomes", () => {
    const perfect = { id: "clear", player: 2, condition: "PERFECT", reward: 3 };
    const bounty = { id: "hunt", player: 1, condition: "DEFEAT", reward: 5 };
    const wave = [
        { enemy: "wolf", bounty: perfect },
        { enemy: "wolf", bounty },
    ];
    const notifications = [];
    const observe = notify("observe", (match, { player, enemies }) => {
        notifications.push({ player, enemies });
        return match;
    });
    const initial = lock(
        makeMatch({
            players: 4,
            strategy: {
                id: "defense",
                initialCommand: null,
                initialize: (self) => ({ ...self, hooks: self.hooks.set(battleSettled, observe) }),
            },
            matchId: "room",
            definition: { rounds: [{ enemies: new Map([[0, wave]]) }, {}] },
        }),
    );
    const normal = victory(initial);
    assert.equal(normal.matchId, "room");
    const [front] = normal.battles;
    leak(front, 1, 4);
    normal.battles[1].players[0].perfect = false;
    normal.battles[3].players[0].continuation = { operators: [], summons: [] };
    front.enemies.reverse();
    assert.equal(settleBatch(initial, { ...normal, matchId: "other" }), initial);
    assert.equal(
        settleBatch(initial, { ...normal, battles: normal.battles.with(1, front) }),
        initial,
    );

    const assist = settleBatch(initial, { ...normal, battles: normal.battles.toReversed() });
    assert.equal(settleBatch(assist, normal), assist);
    const [battle] = assist.phase.plan.battles;
    assert.deepEqual(
        battle.participants.map(({ player, continuation }) => ({ player, continuation })),
        [
            { player: 2, continuation: null },
            { player: 3, continuation: { operators: [], summons: [] } },
        ],
    );
    const [first, second] = initial.phase.plan.battles[0].enemies;
    assert.deepEqual(battle.enemies, [{ id: second.id, player: 0, enemy: "wolf", bounty }]);

    const rescue = victory(assist);
    const [report] = rescue.battles;
    const { id } = report.enemies[0];
    report.enemies[0] = { id: first.id, type: "DEFEATED", defeatedBy: 2 };
    assert.equal(settleBatch(assist, rescue), assist);
    report.enemies[0] = { id, type: "DEFEATED", defeatedBy: null };
    const uncredited = settleBatch(assist, rescue);
    assert.equal(uncredited.players[0].lifePoints, 10);
    assert.deepEqual(
        uncredited.players.map((p) => p.economy.funds),
        [0, 0, 3, 0],
    );
    assert.deepEqual(
        notifications.map(({ player }) => player.index),
        [0, 1, 2, 3],
    );
    const enemies = notifications[0].enemies;
    assert.ok(notifications.every((notice) => notice.enemies === enemies));
    assert.deepEqual(enemies, [
        { ...first, initial: { type: "DEFEATED", defeatedBy: 0 }, assist: null },
        {
            ...second,
            initial: { type: "LEAKED", lifeLoss: 4 },
            assist: { type: "DEFEATED", defeatedBy: null },
        },
    ]);

    report.enemies[0] = { id, type: "DEFEATED", defeatedBy: 3 };
    const next = settleBatch(assist, rescue);
    assert.equal(next.players[0].lifePoints, 10);
    assert.deepEqual(
        next.players.map((p) => p.economy.funds),
        [0, 0, 3, 5],
    );

    leak(report, 0, 0);
    assert.equal(settleBatch(assist, rescue), assist);
    report.enemies[0] = { id, type: "LEAKED", lifeLoss: null };
    const missed = settleBatch(assist, rescue);
    assert.equal(missed.players[0].lifePoints, 6);
    assert.deepEqual(
        missed.players.map((p) => p.economy.funds),
        [0, 0, 3, 0],
    );
});

test("bounties add once without changing the base used by recurring income", () => {
    const wave = [
        { enemy: "wolf", bounty: { id: "hunt", player: 0, condition: "DEFEAT", reward: 3 } },
        { enemy: "wolf", bounty: { id: "clear", player: 0, condition: "PERFECT", reward: 2 } },
    ];
    const first = lock(
        makeMatch({
            players: 1,
            definition: {
                rounds: [
                    { income: 4, enemies: new Map([[0, wave]]) },
                    { income: 5 },
                    { income: 6 },
                ],
            },
            strategy: {
                id: "double-base",
                initialCommand: null,
                initialize: (self) =>
                    setIncomeContribution(self, {
                        id: "double-base",
                        group: null,
                        value: (_match, _player, base) => base,
                    }),
            },
        }),
    );
    const second = settleBatch(first, victory(first));
    assert.equal(second.players[0].economy.funds, 15);
    const battle = lock(second);
    assert.equal(settleBatch(battle, victory(battle)).players[0].economy.funds, 12);
});

test("disabled assistance settles capped losses and eliminates the original seat", () => {
    const checkLoss = notify("check-loss", (match, { player, lifeLoss }) => {
        assert.equal(lifeLoss, player.index === 0 ? 10 : 0);
        return match;
    });
    const defender = operator("defender");
    const start = makeMatch({
        shop: { operators: [slot(defender)] },
        definition: {
            operatorPool: makePool([defender], 1),
            shop: { prices: new Map([[defender, 2]]) },
            battle: { assistStageId: null },
            rounds: [{ enemies: new Map([[0, [{ enemy: "wolf", bounty: null }]]]) }, {}],
        },
        strategy: {
            id: "defense",
            initialCommand: null,
            initialize: (self) => ({ ...self, hooks: self.hooks.set(battleSettled, checkLoss) }),
        },
    });
    const initial = lock(buy(start, 0));
    const result = victory(initial);
    leak(result.battles[0], 0, 15);
    const next = settleBatch(initial, result);
    assert.equal(next.players[0].eliminatedRound, 1);
    assert.equal(applyInput(next, next.players[0].ref, { type: "READY", ready: true }), next);
    assert.equal(next.players[1].shop.page.operators[0].product.definition, defender);
    assert.deepEqual(
        lock(next).phase.plan.battles.map((b) => b.participants[0].player),
        [1],
    );
});

test("locking returns only overflow and elimination returns both carried and stored equipment", () => {
    const shared = operator("shared");
    const personal = operator("personal");
    const gear = equipment("gear");
    let match = makeMatch({
        personalPool: makePool([personal], 1),
        definition: {
            benchSize: 2,
            equipmentSlots: 1,
            operatorPool: makePool([shared], 2),
            equipmentPool: makePool([gear], 3),
            battle: { assistStageId: null },
            rounds: [{ enemies: new Map([[0, [{ enemy: "wolf", bounty: null }]]]) }, {}],
        },
    });
    match = acquireChess(match, match.players[0].ref, normal(shared));
    match = acquireChess(match, match.players[0].ref, normal(personal));
    match = acquireChess(match, match.players[0].ref, normal(shared));
    match = equip(
        acquireEquipment(match, match.players[0].ref, normal(gear), "POOL"),
        match.players[0].ref,
        0,
        0,
        0,
    );
    match = acquireEquipment(match, match.players[0].ref, normal(gear), "POOL");
    match = acquireEquipment(match, match.players[0].ref, normal(gear), "POOL");

    const locked = lock(match);
    assert.equal(pool.remaining(locked.operatorPool, shared), 1);
    assert.equal(pool.remaining(locked.equipmentPool, gear), 1);

    const result = victory(locked);
    leak(result.battles[0], 0, 10);
    const next = settleBatch(locked, result);
    assert.equal(pool.remaining(next.operatorPool, shared), 2);
    assert.equal(pool.remaining(next.players[0].personalPool, personal), 1);
    assert.equal(pool.remaining(next.equipmentPool, gear), 3);
});

test("assistance resumes locked membership and grants layers once from the normal survivors", () => {
    const unit = operator("a", { covenants: ["YAN"] });
    const units = [unit, operator("b"), operator("c")];
    const loadouts = new Map(units.map(({ normal }) => [normal, configuration()]));
    loadouts.set(unit.normal, configuration({ level: 42, extra: "private" }));
    const reward = notify(
        "survivors",
        (match, { player, survivingOperators, assist }) => {
            assert.equal(assist.survivingOperators, 0);
            assert.equal(settleBatch(match, victory(match)), match);
            return grantLayers(match, player, ["YAN"], survivingOperators, permanent);
        },
        (_, { covenants }) =>
            covenants.find(({ id }) => id === "YAN")?.newMilestones.includes(7) ?? false,
    );
    const start = makeMatch({
        loadouts,
        shop: { operators: units.map((item) => slot(item)) },
        definition: {
            rounds: [{ enemies: new Map([[0, [{ enemy: "wolf", bounty: null }]]]) }, {}],
            covenants: [
                {
                    id: "YAN",
                    area: "BOARD_AND_BENCH",
                    tiers: [{ count: 1 }, { count: 1, layers: 7 }],
                    benefits: ({ target, memberships }) =>
                        target.tier === 2 && memberships.includes("YAN"),
                    milestones: [7],
                    initialize: (self) => ({
                        ...self,
                        hooks: self.hooks.set(battleSettled, reward),
                    }),
                },
            ],
        },
    });
    const initial = lock(units.reduce((match, _, index) => buy(match, index, 1), start));
    const [chess] = initial.phase.plan.battles[1].participants[0].chess;
    assert.deepEqual(chess.configuration, configuration({ level: 42 }));
    const normal = victory(initial);
    leak(normal.battles[0], 0, 0);
    const helper = normal.battles[1].players[0];
    helper.covenants[0].temporary = 7;
    helper.survivingOperators = -1;
    assert.equal(settleBatch(initial, normal), initial);
    helper.survivingOperators = 1;
    const snapshot = { chess: chess.id, hpRatio: 1, spRatio: 0.2, respawnRatio: 0 };
    helper.continuation = {
        operators: [{ ...snapshot, extra: true }],
        summons: [],
    };
    const assist = settleBatch(initial, normal);
    assert.equal(grantLayers(assist, assist.players[1].ref, ["YAN"], 1, permanent), assist);
    const [battle] = assist.phase.plan.battles;
    const [resumed] = battle.participants[0].covenants;
    assert.equal(resumed.tier, 2);
    assert.deepEqual(resumed.beneficiaries, [chess.id]);
    assert.deepEqual(battle.participants[0].continuation, { operators: [snapshot], summons: [] });
    const rescue = victory(assist);
    rescue.battles[0].players[0].covenants = helper.covenants;
    assert.equal(settleBatch(assist, rescue), assist);
    const next = settleBatch(assist, victory(assist));
    const yan = next.players[1].covenants.get("YAN");
    assert.equal(yan.permanent, 1);
    assert.equal(yan.temporary, 0);
    assert.deepEqual(yan.claimedMilestones, new Set([7]));
    helper.survivingOperators = 3;
    const more = settleBatch(initial, normal);
    assert.equal(settleBatch(more, victory(more)).players[1].covenants.get("YAN").permanent, 3);
});

test("only permanent intervals crossed after locking count towards rewards", () => {
    const crossings = [];
    const observe = notify("interval", (match, { covenants }) => {
        crossings.push(covenants.find(({ id }) => id === "YAN").crossings);
        return match;
    });
    const start = makeMatch({
        players: 1,
        definition: {
            covenants: [
                {
                    id: "YAN",
                    tiers: [{ count: 0 }],
                    rewardBasis: "PERMANENT",
                    rewardInterval: 3,
                    milestones: [7, 12],
                    initialize: (self) => ({
                        ...self,
                        hooks: self.hooks.set(battleSettled, observe),
                    }),
                },
            ],
        },
    });
    const initial = lock(grantLayers(start, start.players[0].ref, ["YAN"], 5, permanent));
    const result = victory(initial);
    const [balance] = result.battles[0].players[0].covenants;
    balance.permanent = 4;
    assert.equal(settleBatch(initial, result), initial);
    balance.permanent = 1000;
    assert.equal(settleBatch(initial, result), initial);
    balance.permanent = 6;
    balance.temporary = 6;
    settleBatch(initial, result);
    balance.permanent = 10;
    const next = settleBatch(initial, result);
    assert.deepEqual(crossings, [1, 2]);
    assert.deepEqual(next.players[0].covenants.get("YAN").claimedMilestones, new Set([7]));
});

test("paired fronts need a defeated shared boss and a surviving defense to unlock the hidden round", () => {
    const final = lock(
        makeMatch({
            players: 4,
            definition: {
                rounds: [
                    { boss: { type: "FINAL", id: "final" } },
                    {
                        income: 4,
                        boss: {
                            type: "HIDDEN",
                            id: "hidden",
                            unlock: (state, plan) =>
                                plan.battles[0].participants[0].covenants[0].permanent === 0 &&
                                state.players[0].covenants.get("YAN")?.permanent === 8,
                        },
                    },
                ],
                covenants: [{ id: "YAN", tiers: [{ count: 0 }] }],
                battle: { localObjectives: () => ["guard"] },
            },
        }),
    );
    const result = victory(final);
    assert.equal(settleBatch(final, result).phase.outcome.cleared, true);
    Object.assign(result.battles[0].players[0].covenants[0], { permanent: 8, temporary: 3 });
    const twice = [...result.sharedObjectives, ...result.sharedObjectives];
    assert.equal(settleBatch(final, { ...result, sharedObjectives: twice }), final);
    const [left, right] = result.battles;
    left.defenseLife = 0;
    right.defenseLife = 0;
    assert.equal(settleBatch(final, result).phase.outcome.cleared, false);
    right.defenseLife = 1;
    const next = settleBatch(final, { ...result, battles: [right, left] });
    assert.equal(next.players[0].economy.funds, 4);
    assert.equal(next.players[0].covenants.get("YAN").permanent, 8);
    assert.equal(next.players[0].covenants.get("YAN").temporary, 0);
    const hidden = lock(next);
    const loss = victory(hidden);
    loss.sharedObjectives[0].remainingLife = 1;
    const finished = settleBatch(hidden, loss);
    assert.equal(finished.phase.outcome.cleared, true);
    assert.equal(finished.phase.outcome.reason, "BOSS_FAILED");
});
