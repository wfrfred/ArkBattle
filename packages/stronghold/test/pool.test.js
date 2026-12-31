import assert from "node:assert/strict";
import { test } from "node:test";
import { acquireChess, pool, shop, sellChess } from "arkbattle-stronghold/core";
import { makeMatch, operator, pool as makePool, normal, buy } from "./helpers.js";

test("two shops can sell the last copy and new rolls wait until the excess is returned", () => {
    const unit = operator("shared");
    const start = makeMatch({
        definition: {
            operatorPool: makePool([unit], 1),
            shop: {
                prices: new Map([[unit, 2]]),
            },
        },
    });
    const first = buy(start, 0);
    assert.equal(shop.refresh(first, first.players[0].ref).players[0].shop.page.operators[0], null);
    const second = buy(first, 0, 1);
    assert.equal(second.players[1].board.chess.size, 1);

    const oneReturned = sellChess(second, second.players[0].ref, 0);
    assert.equal(
        shop.refresh(oneReturned, oneReturned.players[0].ref).players[0].shop.page.operators[0],
        null,
    );
    const bothReturned = sellChess(oneReturned, oneReturned.players[1].ref, 0);
    const refreshed = shop.manualRefresh(bothReturned, bothReturned.players[0].ref);
    assert.equal(refreshed.players[0].shop.page.operators[0].product.definition, unit);
});

test("a promotion keeps all three personal copies occupied until the elite is sold", () => {
    const unit = operator("base", { tier: 5 });
    const start = makeMatch({ personalPool: makePool([unit], 3) });
    const player = start.players[0].ref;
    const first = acquireChess(start, player, normal(unit));
    const pair = acquireChess(first, player, normal(unit));
    assert.equal(player.get(pair).board.chess.size, 2);
    assert.equal(pool.remaining(player.get(pair).personalPool, unit), 1);

    const merged = acquireChess(pair, player, normal(unit));
    const { board, personalPool } = player.get(merged);
    assert.equal(board.chess.size, 1);
    const [elite] = board.chess.values();
    assert.equal(elite.form, "GOLDEN");
    assert.equal(pool.remaining(personalPool, unit), 0);
    assert.equal(pool.remaining(merged.players[1].personalPool, unit), 3);

    const sold = sellChess(merged, player, elite.ref.id);
    assert.equal(pool.remaining(sold.players[0].personalPool, unit), 3);
});

test("operator queries retain the shared and personal counts of their input match", () => {
    const shared = operator("shared");
    const personal = operator("personal", { tier: 5 });
    const start = makeMatch({
        definition: { operatorPool: makePool([shared], 1) },
        personalPool: makePool([personal], 2),
    });
    const before = pool.operators(start, start.players[0].ref);
    const held = acquireChess(start, start.players[0].ref, normal(personal));
    const depleted = acquireChess(held, held.players[1].ref, normal(shared));

    assert.deepEqual(before.toArray(), [
        { definition: shared, remaining: 1 },
        { definition: personal, remaining: 2 },
    ]);
    assert.deepEqual(pool.operators(depleted, depleted.players[0].ref).toArray(), [
        { definition: personal, remaining: 1 },
    ]);
    assert.deepEqual(pool.operators(depleted, depleted.players[1].ref).toArray(), [
        { definition: personal, remaining: 2 },
    ]);
});

test("a filtered draw respects remaining copies without reserving them", () => {
    const shared = operator("shared");
    const personal = operator("personal", { tier: 5 });
    const start = makeMatch({
        definition: { operatorPool: makePool([shared, operator("other", { tier: 6 })], 1) },
        personalPool: makePool([personal], 2),
    });
    const view = pool
        .operators(start, start.players[1].ref)
        .filter(({ definition }) => definition.tier <= 5);
    const draw = pool.draw(start, start.players[1].ref, view, 5);
    assert.equal(draw.value.length, 3);
    assert.equal(draw.value.filter((unit) => unit === shared).length, 1);
    assert.equal(draw.value.filter((unit) => unit === personal).length, 2);
    assert.deepEqual(
        pool.operators(draw.state, draw.state.players[1].ref).toArray(),
        pool.operators(start, start.players[1].ref).toArray(),
    );
});
