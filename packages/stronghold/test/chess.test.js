// Contract: ../README.md#整备操作
import assert from "node:assert/strict";
import { test } from "node:test";
import {
    acquireChess,
    acquireEquipment,
    confirmChoice,
    copyChess,
    credit,
    equip,
    executeGain,
    getChessDetails,
    installPlayerEffect,
    move,
    quoteSale,
    sell,
    sellChess,
    grantShopBenefit,
    promoteChess,
} from "arkbattle-stronghold/core";
import { buy, makeMatch, offer, operator } from "./helpers.js";

function deploy(match, bench) {
    const entry = match.players[0].formation.bench[bench];
    return move(match, 0, { from: { bench, entry }, to: { tile: [1, 2], direction: "LEFT" } });
}

function gain(id, amount) {
    return {
        id,
        hooks: { gain: [{ invoke: (state, { player }) => credit(state, player, amount) }] },
    };
}

test("gain fixes the whole set of bindings before repetitions and a replay can address just one", () => {
    const extra = gain("gift", 100);
    const install = {
        id: "attach",
        hooks: {
            gain: [
                {
                    invoke: (match, { player, source }) =>
                        installPlayerEffect(match, player, {
                            definition: { id: "granted", garrison: extra },
                            target: { type: "CHESS", chess: source.chess },
                            amount: 1,
                            lifetime: "MATCH",
                        }),
                },
            ],
        },
    };
    const unit = operator("a", { covenants: ["YAN"], garrisons: [install, gain("innate", 1)] });
    const start = makeMatch({
        funds: 0,
        definition: {
            covenants: new Set(["YAN"]),
            covenantDefinitions: [
                {
                    id: "YAN",
                    area: "BOARD_AND_DECK",
                    tiers: [{ count: 1 }],
                    contributions: { gainCount: [() => 2] },
                },
            ],
        },
    });
    const acquired = acquireChess(start, 0, unit);
    assert.equal(acquired.players[0].funds, 2);
    const binding = getChessDetails(acquired, 0, 0).garrisons.at(-1);
    const replay = executeGain(acquired, 0, 0, null, binding.source);
    assert.equal(replay.players[0].funds, 102);
    assert.equal(replay.players[0].roundStats.acquired, 1);
});

test("promotion replaces the carrier in place and resolves its free recruit separately", () => {
    const elite = operator("elite", { normalId: "a", isGolden: true });
    const unit = operator("a", { promotion: { count: 2, target: elite } });
    const candidate = operator("b", { tier: 2 });
    const start = makeMatch({ roster: [unit, candidate], slots: [offer(unit), offer(unit)] });
    let match = deploy(buy(start, 0), 9);
    match = equip(acquireEquipment(match, 0, { id: "cap", upgrade: null }), 0, 0, 0, 1);
    for (const inheritOnPromotion of [false, true]) {
        match = installPlayerEffect(match, 0, {
            definition: { id: "gift", inheritOnPromotion },
            target: { type: "CHESS", chess: 0 },
            lifetime: "MATCH",
            amount: 1,
        });
    }
    const promoted = buy(match, 1);
    const { formation, inventory, choices } = promoted.players[0];
    const [placement] = formation.placements;
    const item = getChessDetails(promoted, 0, placement.entry.chess);
    assert.equal(item.chess.definition, elite);
    assert.deepEqual([placement.tile, placement.direction], [[1, 2], "LEFT"]);
    assert.deepEqual(
        item.effects.map((effect) => effect.definition.inheritOnPromotion),
        [true],
    );
    assert.equal(inventory.equipment[0].id, 0);
    assert.equal(getChessDetails(promoted, 0, 0), null);
    const resolved = confirmChoice(promoted, 0, choices[0].id, candidate.id);
    assert.equal(resolved.players[0].inventory.chess.size, 2);
    assert.equal(resolved.players[0].roundStats.promotions, 1);
    assert.equal(resolved.players[0].roundStats.purchases, 2);
});

test("an overflow gift executes on receipt, then fills the next vacancy without a second gain", () => {
    const sold = {
        id: "sale",
        hooks: { sold: [{ invoke: (state, { price }) => credit(state, 1, price) }] },
    };
    const first = operator("first", { garrisons: [sold] });
    const second = operator("second", { garrisons: [gain("gift", 2)] });
    const match = makeMatch({ funds: 0, definition: { benchSize: 1 }, slots: [offer(first)] });
    const full = acquireChess(buy(match, 0), 0, second);
    assert.equal(full.players[0].funds, 2);
    assert.equal(quoteSale(full, 0, 1), null);
    const next = sell(full, 0, 0);
    assert.equal(next.players[0].formation.bench[0].chess, 1);
    assert.deepEqual(
        next.players.map((p) => p.funds),
        [3, 1],
    );
});

test("exchange replaces the listing once and skips ordinary sale proceeds", () => {
    const first = operator("first");
    const second = operator("second");
    const strategy = {
        id: "exchange",
        command: null,
        contributions: { sale: () => ({ type: "EXCHANGE", offer: 1, benefit: "first" }) },
    };
    const start = makeMatch({ funds: 0, strategy, slots: [offer(first), offer(second)] });
    const ready = grantShopBenefit(buy(start, 0), 0, "first");
    const traded = sell(ready, 0, 0);
    assert.equal(traded.players[0].shop.slots[1].product.definition, first);
    assert.equal(getChessDetails(traded, 0, 1).chess.definition, second);
    assert.equal(traded.players[0].funds, 0);
    assert.equal(sell(traded, 0, 1).players[0].funds, 1);
});

test("a copied carrier has independent equipment and a direct promotion grants no recruitment", () => {
    const elite = operator("elite", { isGolden: true });
    const unit = operator("a", { promotion: { count: 3, target: elite } });
    const start = makeMatch({ roster: [unit, operator("b", { tier: 2 })] });
    const equipped = equip(
        acquireEquipment(acquireChess(start, 0, unit), 0, { id: "cap", upgrade: null }),
        0,
        0,
        0,
        0,
    );
    const copy = copyChess(equipped, 0, 0);
    const next = promoteChess(copy, 0, 1);
    const { inventory, choices } = next.players[0];
    assert.equal(inventory.chess.get(0).equipment[0].id, 0);
    assert.notEqual(inventory.equipment[0].id, 0);
    assert.equal(inventory.chess.get(2).definition, elite);
    assert.equal(choices.length, 0);
});

test("an overflowing copy merges once both gain programs finish", () => {
    const duplicate = {
        id: "duplicate",
        hooks: {
            gain: [
                {
                    accepts: (state, { player }) => state.players[player].roundStats.acquired === 1,
                    invoke: (state, { player, source }) => copyChess(state, player, source.chess),
                },
            ],
        },
    };
    const elite = operator("elite", { isGolden: true });
    const unit = operator("a", {
        promotion: { count: 2, target: elite },
        garrisons: [duplicate, gain("funds", 1)],
    });
    const start = makeMatch({ funds: 0, definition: { benchSize: 1 } });
    const { inventory, formation, funds } = acquireChess(start, 0, unit).players[0];
    assert.equal(funds, 2);
    assert.equal(inventory.chess.get(formation.bench[0].chess).definition, elite);
});

test("a nested vacancy cannot promote a waiting operator halfway through its gain hooks", () => {
    const next = operator("elite", { isGolden: true });
    const seller = {
        id: "trade",
        hooks: {
            gain: [
                {
                    accepts: (state) => state.players[0].roundStats.acquired === 4,
                    invoke: (state) => sellChess(state, 0, 0),
                },
            ],
        },
    };
    const unit = operator("a", {
        promotion: { target: next, count: 3 },
        garrisons: [seller, gain("funds", 10)],
    });
    const start = makeMatch({ funds: 0, definition: { benchSize: 3 } });
    const match = [operator("other"), unit, unit, unit].reduce(
        (state, item) => acquireChess(state, 0, item),
        start,
    );
    assert.equal(match.players[0].funds, 31);
    assert.equal([...match.players[0].inventory.chess.values()][0].definition, next);
});

test("a cycle between two copied bindings stops at the recursive edge", () => {
    const relay = {
        id: "relay",
        hooks: {
            gain: [
                {
                    accepts: (_, ctx) => ctx.retriggered,
                    invoke: (state, ctx) =>
                        executeGain(state, ctx.player, 1 - ctx.source.chess, ctx),
                },
            ],
        },
    };
    const unit = operator("a", { garrisons: [relay, gain("credit", 1)] });
    const start = acquireChess(acquireChess(makeMatch({ funds: 0 }), 0, unit), 0, unit);
    const next = executeGain(start, 0, 0, null, { chess: 0, slot: 0 });
    assert.equal(next.players[0].funds, 4);
});
