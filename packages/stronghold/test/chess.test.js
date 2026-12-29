// Contract: ../README.md#整备操作
import assert from "node:assert/strict";
import { test } from "node:test";
import {
    acquireChess,
    acquireEquipment,
    activeCovenants,
    confirmChoice,
    copyChess,
    credit,
    equip,
    executeGain,
    getChessDetails,
    installPlayerEffect,
    move,
    quoteCommand,
    quoteSale,
    useCommand,
    sell,
    sellChess,
    setExchangeContribution,
    setGainCountContribution,
    setGarrisonProgress,
    shop,
    promoteChess,
} from "arkbattle-stronghold/core";
import {
    buy,
    chessEffect,
    equipment,
    garrison,
    makeMatch,
    effect,
    golden,
    normal,
    notify,
    slot,
    operator,
    pool,
} from "./helpers.js";

function deploy(match, bench, tile = [1, 2]) {
    const entry = match.players[0].formation.bench[bench];
    return move(match, match.players[0].ref, {
        from: { bench, entry },
        to: { tile, direction: "LEFT" },
    });
}

function gain(id, amount) {
    return garrison(id, {
        gain: [notify(id, (state, { player }) => credit(state, player, amount))],
    });
}

test("a replacement for a gain hook runs once under its existing ID", () => {
    const unit = operator("a", {
        garrisons: [
            garrison("reward", {
                gain: [
                    notify("grant", () => assert.fail("superseded")),
                    notify("grant", (state, { player }) => credit(state, player, 2)),
                ],
            }),
        ],
    });
    const match = makeMatch({ funds: 0, definition: { operatorPool: pool([unit]) } });
    const gained = acquireChess(match, match.players[0].ref, normal(unit));
    assert.equal(gained.players[0].economy.funds, 2);
});

test("gain fixes the whole set of bindings before repetitions and a replay can address just one", () => {
    const extra = gain("gift", 100);
    const install = {
        id: "attach",
        gain: [
            notify("attach", (match, { player, source }) =>
                installPlayerEffect(match, player, {
                    definition: chessEffect("granted", { garrison: extra }),
                    source: null,
                    target: { type: "CHESS", chess: source.chess },
                    amount: 1,
                    lifetime: "MATCH",
                }),
            ),
        ],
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
                    initialize: (self) =>
                        setGainCountContribution(self, {
                            id: "YAN",
                            group: null,
                            value: (match, { player }) =>
                                activeCovenants(match, player).some(
                                    ({ definition }) => definition.id === "YAN",
                                )
                                    ? 2
                                    : 1,
                        }),
                },
            ],
        },
    });
    const active = acquireChess(start, start.players[0].ref, normal(partner));
    const acquired = acquireChess(active, active.players[0].ref, normal(unit));
    assert.equal(acquired.players[0].economy.funds, 2);
    const binding = getChessDetails(acquired, acquired.players[0].ref, 1).garrisons.at(-1);
    const replay = executeGain(acquired, acquired.players[0].ref, binding.source, null);
    assert.equal(replay.players[0].economy.funds, 102);
    assert.equal(replay.players[0].roundStats.acquired, 2);
});

test("promotion replaces the carrier in place and resolves its free recruit separately", () => {
    const unit = operator("a", { golden: { id: "elite", requiredCopies: 2 } });
    const candidate = operator("b", { tier: 2 });
    const start = makeMatch({
        definition: { operatorPool: pool([unit, candidate]) },
        shop: { operators: [slot(unit), slot(unit)] },
    });
    let match = deploy(buy(start, 0), 9);
    match = equip(
        acquireEquipment(match, match.players[0].ref, normal(equipment("cap")), "GRANT"),
        match.players[0].ref,
        0,
        0,
        1,
    );
    for (const inheritOnPromotion of [false, true]) {
        match = installPlayerEffect(match, match.players[0].ref, {
            definition: chessEffect("gift", { inheritOnPromotion }),
            source: null,
            target: { type: "CHESS", chess: 0 },
            lifetime: "MATCH",
            amount: 1,
        });
    }
    const promoted = buy(match, 1);
    const { formation, inventory, choices } = promoted.players[0];
    const [placement] = formation.placements;
    const item = getChessDetails(promoted, promoted.players[0].ref, placement.entry.chess);
    assert.equal(item.chess.form, unit.golden);
    assert.deepEqual(item.location, { type: "BOARD", placement });
    assert.deepEqual([placement.tile, placement.direction], [[1, 2], "LEFT"]);
    assert.deepEqual(
        item.effects.map((effect) => effect.definition.inheritOnPromotion),
        [true],
    );
    assert.equal(inventory.equipment[0].id, 0);
    assert.equal(getChessDetails(promoted, promoted.players[0].ref, 0), null);
    const resolved = confirmChoice(
        promoted,
        promoted.players[0].ref,
        choices[0].id,
        candidate.normal.id,
    );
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
    let match = deploy(acquireChess(start, start.players[0].ref, normal(unit)), 9);
    match = deploy(acquireChess(match, match.players[0].ref, normal(support)), 9);
    match = deploy(acquireChess(match, match.players[0].ref, normal(unit)), 9, [2, 2]);
    const promoted = acquireChess(match, match.players[0].ref, normal(unit));
    assert.deepEqual(
        getChessDetails(promoted, promoted.players[0].ref, 4).location.placement.tile,
        [2, 2],
    );
    assert.deepEqual(
        getChessDetails(promoted, promoted.players[0].ref, 1).location.placement.tile,
        [1, 2],
    );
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
        deploy(acquireChess(start, start.players[0].ref, normal(unit)), 0),
        start.players[0].ref,
        normal(other),
    );
    const promoted = promoteChess(full, full.players[0].ref, 0);
    assert.equal(getChessDetails(promoted, promoted.players[0].ref, 2), null);
    assert.deepEqual(promoted.players[0].formation.placements, []);
    const refilled = sell(
        promoted,
        promoted.players[0].ref,
        quoteSale(promoted, promoted.players[0].ref, 1),
    );
    assert.equal(getChessDetails(refilled, refilled.players[0].ref, 2).chess.form, unit.golden);
});

test("an overflow gift executes on receipt, then fills the next vacancy without a second gain", () => {
    const sold = {
        id: "sale",
        gain: [notify("progress", (state, context) => setGarrisonProgress(state, context, 3))],
        sold: [
            notify("sale", (state, { chess, progress }) =>
                credit(state, state.players[1].ref, chess.sellPrice * progress),
            ),
        ],
    };
    const first = operator("first", { garrisons: [sold] });
    const second = operator("second", { garrisons: [gain("gift", 2)] });
    const match = makeMatch({
        funds: 0,
        definition: { benchSize: 1, operatorPool: pool([first, second]) },
        shop: { operators: [slot(first)] },
    });
    const full = acquireChess(buy(match, 0), match.players[0].ref, normal(second));
    assert.equal(full.players[0].economy.funds, 2);
    assert.equal(quoteSale(full, full.players[0].ref, 1), null);
    const next = sell(full, full.players[0].ref, quoteSale(full, full.players[0].ref, 0));
    assert.deepEqual(getChessDetails(next, next.players[0].ref, 1).location, {
        type: "BENCH",
        slot: 0,
    });
    assert.deepEqual(
        next.players.map((p) => p.economy.funds),
        [3, 3],
    );
});

test("a slot command rechecks occupancy when used", () => {
    const initialCommand = {
        id: "grant",
        target: "SLOT",
        cost: 0,
        usage: { type: "UNLIMITED" },
        duringRecruitment: false,
        execute: (match, { player }) => credit(match, player, 1),
    };
    const start = makeMatch({
        funds: 0,
        strategy: { id: "command", initialCommand },
        shop: { operators: [slot(operator("unit"))] },
    });
    const player = start.players[0].ref;
    const target = { type: "SLOT", position: { row: "operators", index: 0 } };
    const quote = quoteCommand(start, player, target);
    assert.ok(quote);
    assert.equal(player.get(useCommand(start, player, quote)).economy.funds, 1);
    const empty = buy(start, 0);
    assert.equal(quoteCommand(empty, player, target), null);
    assert.equal(useCommand(empty, player, quote), empty);
});

test("exchange delivers the current product and returns the sold form to the selected position", () => {
    const first = operator("first", { golden: { id: "elite-first", requiredCopies: 3 } });
    const second = operator("second", { golden: { id: "elite-second", requiredCopies: 3 } });
    const token = effect("exchange");
    const strategy = {
        id: "exchange",
        initialCommand: null,
        initialize: (self) =>
            setExchangeContribution(self, {
                id: "exchange",
                group: null,
                value: (match, { player }) => {
                    const grant = player
                        .get(match)
                        .effects.find((item) => item.definition === token);
                    return grant ? { frozen: true, consume: grant.id } : null;
                },
            }),
    };
    const start = makeMatch({
        funds: 0,
        strategy,
        definition: {
            operatorPool: pool([first, second]),
            shop: {
                prices: new Map([
                    [first, 2],
                    [second, 0],
                ]),
            },
        },
        shop: { operators: [null, slot(second)] },
    });
    const player = start.players[0].ref;
    const ready = installPlayerEffect(acquireChess(start, player, golden(first)), player, {
        definition: token,
        source: null,
        target: { type: "PLAYER" },
        lifetime: "MATCH",
        amount: 1,
    });
    const quote = quoteSale(ready, player, 0);
    assert.equal(quote.type, "EXCHANGE");
    assert.deepEqual(quote.options[0].position, { row: "operators", index: 1 });
    const empty = buy(ready, 1);
    assert.equal(sell(empty, player, quote), empty);
    const changed = shop.setOperatorSlot(ready, player, 1, {
        product: golden(second),
        frozen: false,
    });
    const traded = sell(changed, player, quote);
    const self = player.get(traded);
    assert.equal(self.shop.page.operators[0], null);
    const swapped = self.shop.page.operators[1];
    assert.equal(swapped.product.definition, first);
    assert.equal(swapped.product.form, first.golden);
    assert.equal(swapped.frozen, true);
    assert.equal(shop.resolvePurchasePrice(traded, player, swapped.product), 2);
    assert.equal(getChessDetails(traded, player, 1).chess.form, second.golden);
    assert.equal(self.economy.funds, 0);
    assert.equal(self.roundStats.sold, 0);
    assert.equal(
        self.effects.some((item) => item.definition === token),
        false,
    );
    const sale = quoteSale(traded, player, 1);
    assert.equal(sale.type, "SELL");
    assert.equal(player.get(sell(traded, player, sale)).economy.funds, second.golden.sellPrice);
});

test("a copied carrier has independent equipment and a direct promotion grants no recruitment", () => {
    const unit = operator("a", { golden: { id: "elite", requiredCopies: 3 } });
    const start = makeMatch({
        definition: { operatorPool: pool([unit, operator("b", { tier: 2 })]) },
    });
    const equipped = equip(
        acquireEquipment(
            acquireChess(start, start.players[0].ref, normal(unit)),
            start.players[0].ref,
            normal(equipment("cap")),
            "GRANT",
        ),
        start.players[0].ref,
        0,
        0,
        0,
    );
    const copy = copyChess(equipped, equipped.players[0].ref, 0);
    const next = promoteChess(copy, copy.players[0].ref, 1);
    const { inventory, choices } = next.players[0];
    assert.equal(inventory.chess.get(0).equipment[0].id, 0);
    assert.notEqual(inventory.equipment[0].id, 0);
    assert.equal(inventory.chess.get(2).form, unit.golden);
    assert.equal(choices.length, 0);
});

test("an overflowing copy merges once both gain programs finish", () => {
    const duplicate = {
        id: "duplicate",
        gain: [
            notify(
                "duplicate",
                (state, { player, source }) => copyChess(state, player, source.chess),
                (state, { player }) => state.players[player.index].roundStats.acquired === 1,
            ),
        ],
    };
    const unit = operator("a", {
        golden: { id: "elite", requiredCopies: 2 },
        garrisons: [duplicate, gain("funds", 1)],
    });
    const start = makeMatch({ funds: 0, definition: { benchSize: 1, operatorPool: pool([unit]) } });
    const {
        inventory,
        formation,
        economy: { funds },
    } = acquireChess(start, start.players[0].ref, normal(unit)).players[0];
    assert.equal(funds, 2);
    assert.equal(inventory.chess.get(formation.bench[0].chess).form, unit.golden);
});

test("a copy released from overflow during gain can complete the promotion", () => {
    const trade = {
        id: "free-slot",
        gain: [
            notify(
                "free-slot",
                (state) => sellChess(state, state.players[0].ref, 1),
                (state, { source }) =>
                    getChessDetails(state, state.players[0].ref, source.chess) !== null,
            ),
        ],
    };
    const unit = operator("a", {
        golden: { id: "elite", requiredCopies: 2 },
        garrisons: [trade],
    });
    const seller = operator("seller", {
        garrisons: [
            {
                id: "gift",
                sold: [
                    notify("gift", (state) =>
                        acquireChess(state, state.players[0].ref, normal(unit)),
                    ),
                ],
            },
        ],
    });
    const lineup = [seller, operator("other"), unit];
    const start = makeMatch({ definition: { benchSize: 2, operatorPool: pool(lineup) } });
    const full = lineup.reduce(
        (state, item) => acquireChess(state, state.players[0].ref, normal(item)),
        start,
    );
    const sold = sellChess(full, full.players[0].ref, 0);
    assert.deepEqual(
        [...sold.players[0].inventory.chess.values()].map((chess) => chess.form),
        [unit.golden],
    );
});

test("a cycle between two copied bindings stops at the recursive edge", () => {
    const relay = {
        id: "relay",
        gain: [
            notify(
                "relay",
                (state, ctx) => executeGain(state, ctx.player, 1 - ctx.source.chess, ctx),
                (_, ctx) => ctx.retriggered,
            ),
        ],
    };
    const unit = operator("a", { garrisons: [relay, gain("credit", 1)] });
    const initial = makeMatch({ funds: 0, definition: { operatorPool: pool([unit]) } });
    const start = acquireChess(
        acquireChess(initial, initial.players[0].ref, normal(unit)),
        initial.players[0].ref,
        normal(unit),
    );
    const next = executeGain(
        start,
        start.players[0].ref,
        { type: "INNATE", chess: 0, slot: 0 },
        null,
    );
    assert.equal(next.players[0].economy.funds, 4);
});
