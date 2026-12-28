import assert from "node:assert/strict";
import { test } from "node:test";
import {
    acquireChess,
    confirmChoice,
    credit,
    currentDecision,
    finishSpecialPreparation,
    garrisonProgress,
    garrisonsOf,
    installPlayerEffect,
    lockFormation,
    move,
    offerChoice,
    promoteChess,
    quoteCommand,
    quotePurchase,
    quoteRefresh,
    removePlayerEffect,
    replaceCommand,
    scheduleIncome,
    selectShared,
    sellChess,
    setGarrisonProgress,
    setReady,
    settleBatch,
    useCommand,
} from "arkbattle-stronghold/core";
import {
    buy,
    chessEffect,
    effect,
    equipment,
    garrison,
    makeMatch,
    offer,
    opening,
    operator,
    pool,
    victory,
} from "./helpers.js";

function reward(id, amount) {
    return { id, price: 0, result: { type: "REWARD", reward: { type: "FUNDS", amount } } };
}

function pick(options, overrides = {}) {
    return {
        source: "gift",
        phase: "PREPARATION",
        remaining: 1,
        recruitment: false,
        deliverTogether: false,
        options,
        ...overrides,
    };
}

function nextRound(match) {
    const locked = lockFormation(match, match.round, "TIMEOUT");
    return settleBatch(locked, victory(locked));
}

test("opening stocks once and personal decisions do not consume another seat's shared turn", () => {
    const unit = operator("a", {
        garrisons: [
            {
                id: "invite",
                hooks: {
                    gain: [
                        {
                            invoke: (state, { player }) => {
                                const offered = offerChoice(
                                    state,
                                    player,
                                    pick([reward("invited", 3)], { phase: "SPECIAL_PREPARATION" }),
                                );

                                assert.equal(
                                    selectShared(offered, offered.players[0].ref, 1, "a"),
                                    offered,
                                );

                                return offered;
                            },
                        },
                    ],
                },
            },
        ],
    });
    const selection = {
        id: "shared",
        queue: [1, 0],
        waitForPersonalChoice: true,
        options: [
            reward("a", 2),
            {
                id: "b",
                price: 0,
                result: {
                    type: "REWARD",
                    reward: { type: "OPERATOR", definition: unit, form: "NORMAL" },
                },
            },
        ],
    };
    const start = opening({
        definition: {
            operatorPool: pool([unit]),
            rounds: [{ specialPreparation: { selection }, income: 4 }],
            shop: {
                levels: [{ operatorSlots: 1, equipmentSlots: 0, upgradePrice: null }],
                operatorPrices: new Map([[unit, 2]]),
            },
        },
    });
    let match = offerChoice(start, start.players[0].ref, pick([reward("later", 1)]));
    match = offerChoice(
        match,
        match.players[0].ref,
        pick([reward("early", 5)], { phase: "SPECIAL_PREPARATION" }),
    );
    assert.equal(selectShared(match, match.players[0].ref, 1, "b"), match);
    match = confirmChoice(
        match,
        match.players[0].ref,
        currentDecision(match, match.players[0].ref).id,
        "early",
    );
    match = selectShared(match, match.players[1].ref, 1, "b");
    assert.equal(selectShared(match, match.players[0].ref, 1, "a"), match);
    match = confirmChoice(
        match,
        match.players[1].ref,
        currentDecision(match, match.players[1].ref).id,
        "invited",
    );
    assert.equal(finishSpecialPreparation(match, 1, "COMPLETE"), match);
    const ordinary = finishSpecialPreparation(match, 1, "TIMEOUT");
    assert.deepEqual(
        ordinary.players.map((p) => p.economy.funds),
        [11, 7],
    );
    assert.equal(currentDecision(ordinary, ordinary.players[0].ref).options[0].id, "later");
    assert.equal(ordinary.players[0].shop, start.players[0].shop);
    assert.equal(ordinary.players[0].shop.operators[0].definition, unit);
});

test("multi-pick consumes the current option before appending nested rewards", () => {
    const unit = operator("a", {
        garrisons: [
            {
                id: "gift",
                hooks: {
                    gain: [
                        {
                            invoke: (state, { player }) =>
                                offerChoice(state, player, pick([reward("bonus", 2)])),
                        },
                    ],
                },
            },
        ],
    });
    const choices = [
        {
            id: "a",
            price: 0,
            result: {
                type: "REWARD",
                reward: { type: "OPERATOR", definition: unit, form: "NORMAL" },
            },
        },
        reward("b", 3),
        reward("c", 7),
    ];
    const initial = makeMatch({ funds: 0, definition: { operatorPool: pool([unit]) } });
    const start = offerChoice(
        setReady(initial, initial.players[0].ref, true),
        initial.players[0].ref,
        pick(choices, { remaining: 2 }),
    );
    assert.equal(start.phase.ready.has(start.players[0].ref), false);
    const first = confirmChoice(start, start.players[0].ref, 0, "a");
    assert.equal(confirmChoice(first, first.players[0].ref, 0, "a"), first);
    const second = confirmChoice(first, first.players[0].ref, 0, "b");
    assert.equal(currentDecision(second, second.players[0].ref).options[0].id, "bonus");
    assert.equal(
        confirmChoice(second, second.players[0].ref, 1, "bonus").players[0].economy.funds,
        5,
    );
});

test("phase candidates are fixed for all seats and lock resolves new decisions only once", () => {
    const gift = {
        id: "gift",
        hooks: {
            preparationFinished: [
                {
                    invoke: (match, { player }) =>
                        offerChoice(match, player, pick([reward("take", 4)])),
                },
            ],
        },
    };
    const strategy = {
        id: "prepare",
        initialCommand: null,
        hooks: {
            preparationFinished: [
                {
                    accepts: (_, ctx) => ctx.player.index === 0,
                    invoke: (state) => {
                        const removed = removePlayerEffect(
                            buy(state, state.players[0].shop.operators[0].id),
                            state.players[1].ref,
                            0,
                        );
                        return installPlayerEffect(removed, removed.players[1].ref, {
                            definition: effect(gift.id, gift),
                            source: null,
                            target: { type: "PLAYER" },
                            lifetime: "MATCH",
                            amount: 1,
                        });
                    },
                },
            ],
        },
    };
    let match = makeMatch({ strategy, funds: 0, shop: { operators: [offer(operator("a"))] } });
    for (const { ref: player } of match.players) {
        match = installPlayerEffect(match, player, {
            definition: effect(gift.id, gift),
            source: null,
            target: { type: "PLAYER" },
            lifetime: "MATCH",
            amount: 1,
        });
        match = setReady(match, player, true);
    }
    match = setReady(match, match.players[0].ref, false);
    assert.equal(lockFormation(match, 1, "READY"), match);
    const locked = lockFormation(setReady(match, match.players[0].ref, true), 1, "READY");
    assert.deepEqual(
        locked.players.map((p) => p.economy.funds),
        [4, 0],
    );
    assert.equal(lockFormation(locked, 1, "TIMEOUT"), locked);
    const timedOut = lockFormation(match, 1, "TIMEOUT");
    assert.deepEqual(timedOut.phase.plan, locked.phase.plan);
});

test("overflow grants start contributing after refill and cannot join a phase already in progress", () => {
    const grant = {
        id: "bonus",
        contributions: {
            purchase: [() => ({ type: "DISCOUNT", amount: 2, minimum: 0, benefit: null })],
            refresh: [() => [{ id: "none", type: "FILTER", benefit: null, matches: () => false }]],
        },
        hooks: {
            preparationFinished: [
                { invoke: (state, { player, effect }) => credit(state, player, effect.amount) },
            ],
        },
    };
    const recipient = operator("recipient", {
        garrisons: [
            {
                id: "grant",
                hooks: {
                    gain: [
                        {
                            invoke: (state, { player, source }) =>
                                installPlayerEffect(state, player, {
                                    definition: chessEffect(grant.id, grant),
                                    source: null,
                                    target: { type: "CHESS", chess: source.chess },
                                    lifetime: "MATCH",
                                    amount: 7,
                                }),
                        },
                    ],
                },
            },
        ],
    });
    const makeRoom = {
        id: "make-room",
        location: "BOARD_AND_BENCH",
        hooks: {
            preparationFinished: [
                { invoke: (state, { player, source }) => sellChess(state, player, source.chess) },
            ],
        },
    };
    const host = operator("first", { garrisons: [makeRoom] });
    const item = equipment("item");
    const start = makeMatch({
        definition: {
            benchSize: 1,
            operatorPool: pool([host, recipient]),
            shop: { equipmentPrices: new Map([[item, 4]]) },
        },
        shop: { equipment: [offer(item, 4)] },
    });
    const offerId = start.players[0].shop.equipment[0].id;
    const full = acquireChess(start, start.players[0].ref, host, "NORMAL");
    const first = full.players[0].formation.bench[0].chess;
    const pending = acquireChess(full, full.players[0].ref, recipient, "NORMAL");
    assert.equal(quotePurchase(pending, pending.players[0].ref, offerId).price, 4);
    assert.ok(quoteRefresh(pending, pending.players[0].ref, "MANUAL"));
    assert.equal(lockFormation(pending, 1, "TIMEOUT").players[0].economy.funds, 21);

    const refilled = sellChess(pending, pending.players[0].ref, first);
    assert.equal(quotePurchase(refilled, refilled.players[0].ref, offerId).price, 2);
    assert.equal(quoteRefresh(refilled, refilled.players[0].ref, "MANUAL"), null);
    assert.equal(lockFormation(refilled, 1, "TIMEOUT").players[0].economy.funds, 28);
});

test("inherited garrison progress belongs only to the current host", () => {
    const unit = operator("base", {
        golden: { id: "elite", requiredCopies: 2 },
    });
    const initial = makeMatch({ definition: { benchSize: 1, operatorPool: pool([unit]) } });
    const start = acquireChess(initial, initial.players[0].ref, unit, "NORMAL");
    const chess = start.players[0].formation.bench[0].chess;
    const granted = installPlayerEffect(start, start.players[0].ref, {
        definition: chessEffect("gift", {
            inheritOnPromotion: true,
            garrison: garrison("trained"),
        }),
        source: null,
        target: { type: "CHESS", chess },
        lifetime: "MATCH",
        amount: 1,
    });
    const previous = {
        player: granted.players[0].ref,
        source: garrisonsOf(granted, granted.players[0].ref, chess)[0].source,
    };
    const promoted = promoteChess(
        setGarrisonProgress(granted, previous, 5),
        granted.players[0].ref,
        chess,
    );
    const product = promoted.players[0].formation.bench[0].chess;
    const current = {
        player: promoted.players[0].ref,
        source: garrisonsOf(promoted, promoted.players[0].ref, product)[0].source,
    };
    assert.equal(garrisonProgress(promoted, current), 5);
    const advanced = setGarrisonProgress(promoted, current, 9);
    assert.equal(garrisonProgress(advanced, previous), null);
    assert.equal(setGarrisonProgress(advanced, previous, 10), advanced);
    assert.equal(garrisonProgress(advanced, current), 9);
});

test("effect inputs use map bounds and retain historical source identity", () => {
    const board = { rows: 1, columns: 2, inArea: () => false };
    const source = operator("source");
    const initial = makeMatch({
        definition: { board, benchSize: 1, operatorPool: pool([source]) },
    });
    const start = acquireChess(initial, initial.players[1].ref, source, "NORMAL");
    const chess = start.players[1].formation.bench[0].chess;
    const match = sellChess(start, start.players[1].ref, chess);
    const input = {
        definition: effect("tile"),
        target: { type: "TILE", tile: [1, 0] },
        lifetime: "MATCH",
        source: { player: match.players[1].ref, chess },
        amount: 1,
    };
    assert.deepEqual(
        installPlayerEffect(match, match.players[0].ref, input).players[0].effects[0].source,
        input.source,
    );
    assert.throws(
        () =>
            installPlayerEffect(match, match.players[0].ref, {
                ...input,
                target: { type: "TILE", tile: [0, 1] },
            }),
        RangeError,
    );
});

test("only selected battle grants expire and recurring income survives the one-off payment", () => {
    const unit = operator("a");
    const start = makeMatch({
        definition: {
            operatorPool: pool([unit]),
            covenants: [{ id: "YAN", area: "BOARD_AND_BENCH", tiers: [{ count: 1 }] }],
            rounds: Array.from({ length: 3 }, () => ({
                income: 4,
            })),
        },
    });
    let match = acquireChess(start, start.players[0].ref, unit, "NORMAL");
    match = installPlayerEffect(match, match.players[0].ref, {
        definition: chessEffect("bonus", {
            battle: "DEPLOYED",
            covenant: "YAN",
            garrison: garrison("trained"),
        }),
        source: null,
        target: { type: "CHESS", chess: 0 },
        lifetime: "NEXT_BATTLE",
        amount: 8,
    });
    match = installPlayerEffect(match, match.players[0].ref, {
        definition: {
            id: "recurring",
            battle: null,
            hooks: {
                preparationStarted: [
                    { invoke: (state, { player, effect }) => credit(state, player, effect.amount) },
                ],
            },
        },
        target: { type: "PLAYER" },
        source: null,
        lifetime: "MATCH",
        amount: 1,
    });
    match = setGarrisonProgress(
        match,
        { player: match.players[0].ref, source: { type: "GRANTED", chess: 0, effect: 0 } },
        7,
    );
    const benched = lockFormation(
        scheduleIncome(match, match.players[0].ref, { source: "payout", amount: 2 }),
        1,
        "TIMEOUT",
    );
    const reserve = benched.phase.plan.battles[0].participants[0];
    assert.deepEqual(reserve.chess[0].garrisons, []);
    assert.deepEqual(reserve.covenants, []);
    const next = settleBatch(benched, victory(benched));
    assert.equal(next.players[0].economy.funds, 7);
    const placed = move(next, next.players[0].ref, {
        from: { bench: 9, entry: next.players[0].formation.bench[9] },
        to: { tile: [0, 0], direction: "RIGHT" },
    });
    const battle = lockFormation(placed, 2, "TIMEOUT");
    const participant = battle.phase.plan.battles[0].participants[0];
    assert.deepEqual(participant.covenants[0].beneficiaries, [0]);
    assert.equal(participant.grants[0].amount, 8);
    assert.equal(participant.chess[0].garrisons[0].progress, 7);
    const third = settleBatch(battle, victory(battle));
    assert.equal(third.players[0].economy.funds, 5);
    assert.deepEqual(
        lockFormation(third, 3, "TIMEOUT").phase.plan.battles[0].participants[0].grants,
        [],
    );
});

test("replacing even the same command invalidates its quote and round uses reset independently", () => {
    const command = {
        id: "pay",
        duringRecruitment: false,
        cost: 2,
        target: "NONE",
        usage: { type: "ROUND", count: 1 },
        execute: (match) =>
            scheduleIncome(match, match.players[1].ref, { source: "gift", amount: 5 }),
    };
    const match = makeMatch({ strategy: { id: "strategy", initialCommand: command } });
    const target = { type: "NONE" };
    const stale = quoteCommand(match, match.players[0].ref, target);
    const replaced = replaceCommand(match, match.players[0].ref, command);
    assert.equal(useCommand(replaced, replaced.players[0].ref, stale), replaced);
    const used = useCommand(
        replaced,
        replaced.players[0].ref,
        quoteCommand(replaced, replaced.players[0].ref, target),
    );
    assert.equal(quoteCommand(used, used.players[0].ref, target), null);
    const next = nextRound(used);
    assert.equal(next.players[1].economy.funds, 5);
    assert.equal(
        quoteCommand(credit(next, next.players[0].ref, 2), next.players[0].ref, target).price,
        2,
    );
});

test("multiple picks reserve distinct bounties and enough funds to complete the selection", () => {
    function bounty(id, enemy, price) {
        return {
            id,
            price,
            result: {
                type: "BOUNTY",
                enemy,
                bounty: { id: enemy, condition: "PERFECT", reward: 2 },
            },
        };
    }
    const unit = operator("a", {
        garrisons: [
            {
                id: "bounty",
                hooks: {
                    gain: [
                        {
                            invoke: (state, { player }) =>
                                offerChoice(state, player, pick([bounty("duplicate", "b", 0)])),
                        },
                    ],
                },
            },
        ],
    });
    const options = [
        {
            id: "gift",
            price: 0,
            result: {
                type: "REWARD",
                reward: { type: "OPERATOR", definition: unit, form: "NORMAL" },
            },
        },
        bounty("paid", "a", 1),
        bounty("free", "a", 0),
        bounty("second", "b", 1),
    ];
    const initial = makeMatch({ funds: 1, definition: { operatorPool: pool([unit]) } });
    const start = offerChoice(
        initial,
        initial.players[0].ref,
        pick(options, { remaining: 3, deliverTogether: true }),
    );
    const pending = confirmChoice(start, start.players[0].ref, 0, "gift");
    assert.equal(confirmChoice(pending, pending.players[0].ref, 0, "paid"), pending);
    const first = confirmChoice(pending, pending.players[0].ref, 0, "free");
    assert.equal(confirmChoice(first, first.players[0].ref, 0, "paid"), first);
    const resolved = confirmChoice(first, first.players[0].ref, 0, "second");
    assert.equal(currentDecision(resolved, resolved.players[0].ref), undefined);
    assert.deepEqual(
        resolved.phase.encounter.enemies.get(0).map((b) => b.enemy),
        ["a", "b"],
    );
});

test("recruitment preserves the quoted options and reserves enough funds through timeout", () => {
    const target = { type: "NONE" };
    const command = {
        id: "paid",
        target: target.type,
        cost: 1,
        usage: { type: "UNLIMITED" },
        duringRecruitment: true,
        execute: (match) => match,
    };
    const match = makeMatch({ strategy: { id: "strategy", initialCommand: command }, funds: 2 });
    const options = [
        { ...reward("full", 0), price: 2 },
        { ...reward("grant", 3), price: 1 },
    ];
    const pending = offerChoice(match, match.players[0].ref, pick(options, { recruitment: true }));
    options[1].price = 0;
    options[1].result.reward.amount = 10;

    const queued = offerChoice(
        pending,
        pending.players[0].ref,
        pick([{ ...reward("second", 0), price: 1 }]),
    );
    assert.equal(confirmChoice(queued, queued.players[0].ref, 0, "full"), queued);
    assert.equal(quoteCommand(queued, queued.players[0].ref, target), null);
    assert.equal(lockFormation(queued, 1, "TIMEOUT").players[0].economy.funds, 3);

    const quote = quoteCommand(pending, pending.players[0].ref, target);
    const used = useCommand(pending, pending.players[0].ref, quote);
    assert.equal(quoteCommand(used, used.players[0].ref, target), null);
    assert.equal(useCommand(used, used.players[0].ref, quote), used);
    assert.equal(lockFormation(used, 1, "TIMEOUT").players[0].economy.funds, 3);
});
