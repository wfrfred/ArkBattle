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
    setGarrisonProgress,
    grantShopBenefit,
    promoteChess,
} from "arkbattle-stronghold/core";
import {
    buy,
    chessEffect,
    equipment,
    garrison,
    makeMatch,
    offer,
    operator,
    pool,
} from "./helpers.js";

function deploy(match, bench, tile = [1, 2]) {
    const entry = match.players[0].formation.bench[bench];
    return move(match, 0, { from: { bench, entry }, to: { tile, direction: "LEFT" } });
}

function gain(id, amount) {
    return garrison(id, {
        hooks: { gain: [{ invoke: (state, { player }) => credit(state, player, amount) }] },
    });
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
                            definition: chessEffect("granted", { garrison: extra }),
                            source: null,
                            target: { type: "CHESS", chess: source.chess },
                            amount: 1,
                            lifetime: "MATCH",
                        }),
                },
            ],
        },
    };
    const partner = operator("b", { covenants: ["YAN"] });
    const unit = operator("a", { garrisons: [install, gain("innate", 1)] });
    const start = makeMatch({
        funds: 0,
        definition: {
            operatorPool: pool([partner, unit]),
            covenants: [
                {
                    id: "YAN",
                    area: "BOARD_AND_BENCH",
                    tiers: [{ count: 1 }],
                    contributions: { gainCount: [() => 2] },
                },
            ],
        },
    });
    const active = acquireChess(start, 0, partner, "NORMAL");
    const acquired = acquireChess(active, 0, unit, "NORMAL");
    assert.equal(acquired.players[0].funds, 2);
    const binding = getChessDetails(acquired, 0, 1).garrisons.at(-1);
    const replay = executeGain(acquired, 0, binding.source, null);
    assert.equal(replay.players[0].funds, 102);
    assert.equal(replay.players[0].roundStats.acquired, 2);
});

test("promotion replaces the carrier in place and resolves its free recruit separately", () => {
    const unit = operator("a", { golden: { id: "elite", requiredCopies: 2 } });
    const candidate = operator("b", { tier: 2 });
    const start = makeMatch({
        definition: { operatorPool: pool([unit, candidate]) },
        shop: { operators: [offer(unit), offer(unit)] },
    });
    const [first, second] = start.players[0].shop.operators;
    let match = deploy(buy(start, first.id), 9);
    match = equip(acquireEquipment(match, 0, equipment("cap"), "GRANT"), 0, 0, 0, 1);
    for (const inheritOnPromotion of [false, true]) {
        match = installPlayerEffect(match, 0, {
            definition: chessEffect("gift", { inheritOnPromotion }),
            source: null,
            target: { type: "CHESS", chess: 0 },
            lifetime: "MATCH",
            amount: 1,
        });
    }
    const promoted = buy(match, second.id);
    const { formation, inventory, choices } = promoted.players[0];
    const [placement] = formation.placements;
    const item = getChessDetails(promoted, 0, placement.entry.chess);
    assert.equal(item.chess.form, unit.golden);
    assert.deepEqual(item.location, { type: "BOARD", placement });
    assert.deepEqual([placement.tile, placement.direction], [[1, 2], "LEFT"]);
    assert.deepEqual(
        item.effects.map((effect) => effect.definition.inheritOnPromotion),
        [true],
    );
    assert.equal(inventory.equipment[0].id, 0);
    assert.equal(getChessDetails(promoted, 0, 0), null);
    const resolved = confirmChoice(promoted, 0, choices[0].id, candidate.normal.id);
    assert.equal(resolved.players[0].inventory.chess.size, 2);
    assert.equal(resolved.players[0].roundStats.promotions, 1);
    assert.equal(resolved.players[0].roundStats.purchases, 2);
});

test("promotion skips a material tile already occupied in the product's slot", () => {
    const unit = operator("a", {
        golden: { id: "elite", requiredCopies: 3, placement: { slot: "SUPPORT" } },
    });
    const support = operator("support", { placement: { slot: "SUPPORT" } });
    const start = makeMatch({ definition: { operatorPool: pool([unit, support]) } });
    let match = deploy(acquireChess(start, 0, unit, "NORMAL"), 9);
    match = deploy(acquireChess(match, 0, support, "NORMAL"), 9);
    match = deploy(acquireChess(match, 0, unit, "NORMAL"), 9, [2, 2]);
    const promoted = acquireChess(match, 0, unit, "NORMAL");
    assert.deepEqual(getChessDetails(promoted, 0, 4).location.placement.tile, [2, 2]);
    assert.deepEqual(getChessDetails(promoted, 0, 1).location.placement.tile, [1, 2]);
});

test("a promotion over deployment capacity waits for a bench vacancy", () => {
    const unit = operator("a", {
        golden: { id: "elite", requiredCopies: 2, placement: { deploymentCost: 2 } },
    });
    const other = operator("other");
    const start = makeMatch({
        definition: { operatorPool: pool([unit, other]), initialDeploymentLimit: 1, benchSize: 1 },
    });
    const full = acquireChess(
        deploy(acquireChess(start, 0, unit, "NORMAL"), 0),
        0,
        other,
        "NORMAL",
    );
    const promoted = promoteChess(full, 0, 0);
    assert.equal(getChessDetails(promoted, 0, 2), null);
    assert.deepEqual(promoted.players[0].formation.placements, []);
    const refilled = sell(promoted, 0, quoteSale(promoted, 0, 1));
    assert.equal(getChessDetails(refilled, 0, 2).chess.form, unit.golden);
});

test("an overflow gift executes on receipt, then fills the next vacancy without a second gain", () => {
    const sold = {
        id: "sale",
        hooks: {
            gain: [{ invoke: (state, context) => setGarrisonProgress(state, context, 3) }],
            sold: [
                {
                    invoke: (state, { chess, progress }) =>
                        credit(state, 1, chess.sellPrice * progress),
                },
            ],
        },
    };
    const first = operator("first", { garrisons: [sold] });
    const second = operator("second", { garrisons: [gain("gift", 2)] });
    const match = makeMatch({
        funds: 0,
        definition: { benchSize: 1, operatorPool: pool([first, second]) },
        shop: { operators: [offer(first)] },
    });
    const full = acquireChess(
        buy(match, match.players[0].shop.operators[0].id),
        0,
        second,
        "NORMAL",
    );
    assert.equal(full.players[0].funds, 2);
    assert.equal(quoteSale(full, 0, 1), null);
    const next = sell(full, 0, quoteSale(full, 0, 0));
    assert.deepEqual(getChessDetails(next, 0, 1).location, { type: "BENCH", slot: 0 });
    assert.deepEqual(
        next.players.map((p) => p.funds),
        [3, 3],
    );
});

test("exchange replaces the listing once and skips ordinary sale proceeds", () => {
    const first = operator("first");
    const second = operator("second");
    const strategy = {
        id: "exchange",
        initialCommand: null,
        contributions: { exchange: () => ({ price: 2, frozen: true, benefit: "first" }) },
    };
    const start = makeMatch({
        funds: 0,
        strategy,
        shop: { operators: [offer(first), offer(second), offer(operator("third"))] },
    });
    const [a, b, c] = start.players[0].shop.operators;
    const ready = grantShopBenefit(buy(start, a.id), 0, "first", 1);
    const quote = quoteSale(ready, 0, 0);
    const empty = buy(buy(ready, b.id), c.id);
    assert.equal(sell(empty, 0, quote), empty);
    const traded = sell(ready, 0, quote);
    const index = traded.players[0].shop.operators.findIndex((item) => item?.definition === first);
    const swapped = traded.players[0].shop.operators[index];
    assert.deepEqual([swapped.price, swapped.frozen], [2, true]);
    assert.equal(
        getChessDetails(traded, 0, 1).chess.definition,
        ready.players[0].shop.operators[index].definition,
    );
    assert.equal(traded.players[0].funds, 0);
    assert.equal(sell(traded, 0, quoteSale(traded, 0, 1)).players[0].funds, 1);
});

test("a copied carrier has independent equipment and a direct promotion grants no recruitment", () => {
    const unit = operator("a", { golden: { id: "elite", requiredCopies: 3 } });
    const start = makeMatch({
        definition: { operatorPool: pool([unit, operator("b", { tier: 2 })]) },
    });
    const equipped = equip(
        acquireEquipment(acquireChess(start, 0, unit, "NORMAL"), 0, equipment("cap"), "GRANT"),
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
    assert.equal(inventory.chess.get(2).form, unit.golden);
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
    const unit = operator("a", {
        golden: { id: "elite", requiredCopies: 2 },
        garrisons: [duplicate, gain("funds", 1)],
    });
    const start = makeMatch({ funds: 0, definition: { benchSize: 1, operatorPool: pool([unit]) } });
    const { inventory, formation, funds } = acquireChess(start, 0, unit, "NORMAL").players[0];
    assert.equal(funds, 2);
    assert.equal(inventory.chess.get(formation.bench[0].chess).form, unit.golden);
});

test("a copy released from overflow during gain can complete the promotion", () => {
    const trade = {
        id: "free-slot",
        hooks: {
            gain: [
                {
                    accepts: (state, { source }) =>
                        getChessDetails(state, 0, source.chess) !== null,
                    invoke: (state) => sellChess(state, 0, 1),
                },
            ],
        },
    };
    const unit = operator("a", {
        golden: { id: "elite", requiredCopies: 2 },
        garrisons: [trade],
    });
    const seller = operator("seller", {
        garrisons: [
            {
                id: "gift",
                hooks: { sold: [{ invoke: (state) => acquireChess(state, 0, unit, "NORMAL") }] },
            },
        ],
    });
    const lineup = [seller, operator("other"), unit];
    const start = makeMatch({ definition: { benchSize: 2, operatorPool: pool(lineup) } });
    const full = lineup.reduce((state, item) => acquireChess(state, 0, item, "NORMAL"), start);
    const sold = sellChess(full, 0, 0);
    assert.deepEqual(
        [...sold.players[0].inventory.chess.values()].map((chess) => chess.form),
        [unit.golden],
    );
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
    const initial = makeMatch({ funds: 0, definition: { operatorPool: pool([unit]) } });
    const start = acquireChess(acquireChess(initial, 0, unit, "NORMAL"), 0, unit, "NORMAL");
    const next = executeGain(start, 0, { type: "INNATE", chess: 0, slot: 0 }, null);
    assert.equal(next.players[0].funds, 4);
});
