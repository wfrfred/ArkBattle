// Contract: ../README.md#回合与战果
import assert from "node:assert/strict";
import { test } from "node:test";
import {
    createMatchState,
    grantLayers,
    lockFormation,
    scheduleIncome,
    settleBatch,
} from "arkbattle-stronghold/core";
import { buy, makeMatch, offer, operator, victory } from "./helpers.js";

function lock(match) {
    return lockFormation(match, match.round, "TIMEOUT");
}

function leak(battle, index, lifeLoss) {
    battle.end = "DEFEAT";
    battle.players[0].perfect = false;
    Object.assign(battle.enemies[index], { defeatedBy: null, lifeLoss });
}

test("assistance keeps original seats, resumes the helper and pays each bounty once", () => {
    const unit = operator("a", { covenants: ["YAN"] });
    const { definition, players, seed } = makeMatch({
        players: 4,
        roster: [unit],
        slots: [offer(unit)],
        definition: {
            matchId: "room",
            versions: { rules: "1", battle: "2" },
            covenants: new Set(["YAN"]),
            covenantDefinitions: [
                {
                    id: "YAN",
                    area: "BOARD_AND_DECK",
                    tiers: [{ count: 1 }, { count: 1, layers: 7 }],
                    benefits: (_, { target }) => target.tier === 2,
                    milestones: [7],
                    hooks: {
                        battleSettled: [
                            {
                                accepts: (_, { covenant }) => covenant.newMilestones?.includes(7),
                                invoke: (match, { player }) =>
                                    scheduleIncome(match, player, {
                                        source: "milestone",
                                        amount: 4,
                                    }),
                            },
                        ],
                    },
                },
            ],
        },
    });
    const encounter = {
        enemies: new Map([
            [0, ["wolf"]],
            [1, ["wolf"]],
            [2, ["guard"]],
        ]),
        bounties: [
            { id: "a", player: 0, enemy: "wolf", condition: "DEFEAT", reward: 5 },
            { id: "b", player: 2, enemy: "guard", condition: "PERFECT", reward: 3 },
        ],
    };
    const start = createMatchState({
        definition,
        seed,
        encounter,
        selection: null,
        players: players.map(({ roster, lifePoints, funds, shop, strategy }) => ({
            roster,
            lifePoints,
            funds,
            shop,
            strategy: strategy.definition,
        })),
    });
    const initial = lock(buy(start, 0, 2));
    const plan = initial.phase.plan;
    assert.deepEqual(JSON.parse(JSON.stringify(plan)), plan);
    const normal = victory(initial);
    leak(normal.battles[0], 0, 4);
    leak(normal.battles[1], 0, 15);
    const helper = normal.battles[2].players[0];
    const [balance] = helper.covenants;
    helper.covenants = [{ ...balance, newMilestones: [7] }];
    assert.equal(settleBatch(initial, normal), initial);
    helper.covenants = [{ ...balance, temporary: 7, newMilestones: [] }];
    assert.equal(settleBatch(initial, normal), initial);
    helper.covenants = [{ ...balance, temporary: 7, crossings: 1 }];
    assert.equal(settleBatch(initial, normal), initial);
    helper.covenants = [{ ...balance, temporary: 7 }];
    helper.continuation = {
        player: 2,
        summons: [],
        operators: [{ chess: 0, hpRatio: 0, spRatio: 0, respawnRatio: 0.4 }],
    };
    const duplicate = normal.battles.with(1, normal.battles[0]);
    assert.equal(settleBatch(initial, { ...normal, battles: duplicate }), initial);
    assert.equal(settleBatch(initial, { ...normal, matchId: "other" }), initial);
    assert.equal(
        settleBatch(initial, { ...normal, versions: { rules: "1", battle: "3" } }),
        initial,
    );

    const assist = settleBatch(initial, { ...normal, battles: normal.battles.toReversed() });
    assert.equal(settleBatch(assist, normal), assist);
    assert.equal(assist.round, 1);
    assert.equal(assist.players[2].funds, 20);
    const [battle] = assist.phase.plan.battles;
    assert.deepEqual(
        battle.participants.map((p) => p.player),
        [2, 3],
    );
    const resumed = battle.participants[0].covenants[0];
    assert.equal(resumed.tier, 2);
    assert.deepEqual(resumed.claimedMilestones, [7]);
    assert.deepEqual(resumed.beneficiaries, [0]);
    assert.deepEqual(battle.continuation, [helper.continuation]);
    assert.deepEqual(
        battle.enemies.map((e) => [e.player, e.pendingLoss]),
        [
            [0, 4],
            [1, 15],
        ],
    );
    normal.battles[2].enemies[0].lifeLoss = 10;
    const rescue = victory(assist);
    const [report] = rescue.battles;
    report.enemies[0].defeatedBy = 3;
    leak(report, 1, 15);
    const invalid = structuredClone(rescue);
    invalid.battles[0].enemies[1].player = 3;
    assert.equal(settleBatch(assist, invalid), assist);
    const repeatedLayers = structuredClone(rescue);
    repeatedLayers.battles[0].players[0].covenants = helper.covenants;
    assert.equal(settleBatch(assist, repeatedLayers), assist);
    const next = settleBatch(assist, rescue);
    assert.equal(next.round, 2);
    assert.deepEqual(
        next.players.map((p) => p.lifePoints),
        [10, 0, 10, 10],
    );
    assert.deepEqual(
        next.players.map((p) => p.funds),
        [0, 20, 7, 5],
    );
    assert.equal(next.players[1].eliminatedRound, 1);
    assert.deepEqual(
        lock(next).phase.plan.battles.map((b) => b.participants[0].player),
        [0, 2, 3],
    );
});

test("permanent rewards count only intervals crossed since formation lock", () => {
    const start = makeMatch({
        players: 1,
        definition: {
            covenants: new Set(["YAN"]),
            covenantDefinitions: [
                {
                    id: "YAN",
                    tiers: [{ count: 0 }],
                    rewardBasis: "PERMANENT",
                    rewardInterval: 3,
                    milestones: [7, 12],
                    hooks: {
                        battleSettled: [
                            {
                                invoke: (match, { player, covenant }) =>
                                    scheduleIncome(match, player, {
                                        source: "interval",
                                        amount: covenant.crossings,
                                    }),
                            },
                        ],
                    },
                },
            ],
        },
    });
    const initial = lock(grantLayers(start, 0, "YAN", 5));
    const result = victory(initial);
    const player = result.battles[0].players[0];
    player.covenants = [{ id: "YAN", permanent: 4, temporary: 6 }];
    assert.equal(settleBatch(initial, result), initial);
    player.covenants = [{ id: "YAN", permanent: 10, temporary: 6, crossings: 3 }];
    assert.equal(settleBatch(initial, result), initial);
    player.covenants = [{ id: "YAN", permanent: 10, temporary: 6, newMilestones: [7] }];
    const next = settleBatch(initial, result);
    assert.equal(next.players[0].funds, 2);
    assert.deepEqual(next.players[0].covenants.get("YAN").claimedMilestones, new Set([7]));
});

test("paired fronts share one verdict and a hidden defeat preserves the round 14 clear", () => {
    const rounds = Array.from({ length: 13 }, () => ({ specialPreparation: false, bossId: null }));
    rounds.push(
        { specialPreparation: false, bossId: "final" },
        { specialPreparation: false, bossId: "hidden", hidden: true, income: 4 },
    );
    let match = makeMatch({
        players: 4,
        definition: {
            rounds,
            covenants: new Set(["YAN"]),
            covenantDefinitions: [{ id: "YAN", tiers: [{ count: 0 }] }],
            battle: {
                localObjectives: () => ["guard"],
                unlockHidden: (state, plan) =>
                    plan.battles[0].participants[0].covenants[0].permanent === 0 &&
                    state.players[0].covenants.get("YAN")?.permanent === 8,
            },
        },
    });
    for (let round = 1; round < 14; round++) {
        const battle = lock(match);
        match = settleBatch(battle, victory(battle));
    }
    const final = lock(match);
    const plan = final.phase.plan;
    assert.deepEqual(
        plan.battles.map((b) => b.participants.map((p) => p.player)),
        [
            [0, 1],
            [2, 3],
        ],
    );
    assert.deepEqual(plan.sharedObjectives, [
        { id: "final", battles: plan.battles.map((b) => b.id) },
    ]);
    const result = victory(final);
    assert.equal(settleBatch(final, result).phase.outcome.cleared, true);
    Object.assign(result.battles[0].players[0].covenants[0], { permanent: 8, temporary: 3 });
    const twice = [...result.sharedObjectives, ...result.sharedObjectives];
    assert.equal(settleBatch(final, { ...result, sharedObjectives: twice }), final);
    const next = settleBatch(final, { ...result, battles: result.battles.toReversed() });
    assert.deepEqual(next, settleBatch(final, result));
    assert.equal(next.round, 15);
    assert.equal(next.phase.type, "PREPARATION");
    assert.equal(next.players[0].funds, 4);
    assert.deepEqual(
        next.players.map((p) => p.covenants.get("YAN")?.permanent ?? 0),
        [8, 0, 0, 0],
    );
    assert.equal(next.players[0].covenants.get("YAN").temporary, 0);
    const hidden = lock(next);
    assert.equal(settleBatch(hidden, result), hidden);
    assert.equal(settleBatch(hidden, victory(hidden)).phase.outcome.reason, "BOSS_DEFEATED");
    const loss = victory(hidden);
    loss.sharedObjectives[0].remainingLife = 1;
    for (const battle of loss.battles) {
        battle.end = "DEFEAT";
    }
    const finished = settleBatch(hidden, loss);
    assert.equal(finished.phase.type, "FINISHED");
    assert.equal(finished.phase.outcome.cleared, true);
    assert.equal(finished.phase.outcome.reason, "BOSS_FAILED");
    assert.equal(settleBatch(finished, loss), finished);
});
