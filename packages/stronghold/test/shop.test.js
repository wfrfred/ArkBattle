import assert from "node:assert/strict";
import { test } from "node:test";
import { operatorPrices } from "arkbattle-stronghold/content";
import { shop } from "arkbattle-stronghold/core";
import { makeMatch, operator, pool, slot } from "./helpers.js";

test("round restocking keeps the frozen operator in place and unfreezes it", () => {
    const units = ["A", "B", "C"].map((id) => operator(id));
    const start = makeMatch({
        definition: {
            operatorPool: pool(units),
            shop: { prices: new Map(units.map((unit) => [unit, operatorPrices[1]])) },
        },
    });
    const player = start.players[0].ref;
    const frozen = shop.setFrozen(start, player, [{ row: "operators", index: 2 }], true);
    const kept = player.get(start).shop.page.operators[2];
    const restocked = player.get(shop.roundRefresh(frozen, player));
    assert.deepEqual(restocked.shop.page.operators[2], kept);
    const manual = player.get(shop.manualRefresh(frozen, player));
    assert.notEqual(manual.shop.page.operators[2].product.definition, kept.product.definition);
});

test("manual refresh spends the free use before charging one fund", () => {
    const start = makeMatch({
        funds: 1,
        freeRefreshes: 1,
    });
    const player = start.players[0].ref;
    const free = shop.manualRefresh(start, player);
    assert.equal(player.get(free).shop.freeRefreshes, 0);
    assert.equal(player.get(free).economy.funds, 1);
    assert.equal(player.get(shop.manualRefresh(free, player)).economy.funds, 0);
});

test("upgrading to level two adds an empty operator slot without restocking", () => {
    const unit = operator("unit");
    const start = makeMatch({
        funds: 5,
        definition: {
            operatorPool: pool([unit], 12),
            shop: { prices: new Map([[unit, operatorPrices[1]]]) },
        },
    });
    const player = start.players[0].ref;
    const upgraded = player.get(shop.upgrade(start, player));
    assert.deepEqual(upgraded.shop.page.operators, [slot(unit), slot(unit), slot(unit), null]);
    assert.equal(upgraded.shop.page.equipment.length, 1);
    assert.equal(upgraded.economy.funds, 0);
});
