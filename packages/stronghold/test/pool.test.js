import assert from "node:assert/strict";
import { test } from "node:test";
import {
    acquireChess,
    acquireEquipment,
    pool,
    purchase,
    quotePurchase,
    quoteRefresh,
    refreshShop,
    sellChess,
} from "arkbattle-stronghold/core";
import { equipment, makeMatch, opening, operator, pool as makePool } from "./helpers.js";

test("two shops can sell the last copy and new rolls wait until the excess is returned", () => {
    const unit = operator("shared");
    const start = opening({
        definition: {
            operatorPool: makePool([unit], 1),
            shop: {
                levels: [{ operatorSlots: 1, equipmentSlots: 0, upgradePrice: null }],
                operatorPrices: new Map([[unit, 2]]),
            },
        },
    });
    const [a, b] = start.players.map(({ shop }, player) =>
        quotePurchase(start, player, shop.operators[0].id),
    );
    const first = purchase(start, 0, a);
    assert.equal(quoteRefresh(first, 0, "MANUAL"), null);
    const second = purchase(first, 1, b);
    assert.equal(second.players[1].inventory.chess.size, 1);

    const oneReturned = sellChess(second, 0, 0);
    assert.equal(quoteRefresh(oneReturned, 0, "MANUAL"), null);
    const bothReturned = sellChess(oneReturned, 1, 0);
    const refreshed = refreshShop(bothReturned, 0, quoteRefresh(bothReturned, 0, "MANUAL"));
    assert.equal(refreshed.players[0].shop.operators[0].definition, unit);
});

test("a two-copy promotion occupies three personal copies until the elite is sold", () => {
    const unit = operator("base", { golden: { id: "elite", requiredCopies: 2 } });
    const start = makeMatch({ personalPool: makePool([unit], 3) });
    const first = acquireChess(start, 0, unit, "NORMAL");
    const merged = acquireChess(first, 0, unit, "NORMAL");

    assert.deepEqual(pool.operators(merged, 0).toArray(), []);
    assert.equal(pool.remaining(merged.players[1].personalPool, unit), 3);

    const [elite] = merged.players[0].inventory.chess.values();
    const sold = sellChess(merged, 0, elite.id);
    assert.equal(pool.remaining(sold.players[0].personalPool, unit), 3);
});

test("merging a gift with a drawn item releases only the drawn copy before the merge hook", () => {
    const drum = equipment("drum", { upgrade: equipment("gold") });
    const start = makeMatch({
        definition: { equipmentPool: makePool([drum], 2) },
        strategy: {
            id: "check",
            initialCommand: null,
            hooks: {
                equipmentMerged: [
                    {
                        invoke: (match) => {
                            assert.equal(pool.remaining(match.equipmentPool, drum), 1);
                            return match;
                        },
                    },
                ],
            },
        },
    });
    const held = acquireEquipment(start, 1, drum, "POOL");
    const drawn = acquireEquipment(held, 0, drum, "POOL");
    assert.equal(pool.remaining(drawn.equipmentPool, drum), 0);
    const merged = acquireEquipment(drawn, 0, drum, "GRANT");
    assert.equal(merged.players[0].inventory.equipment[0].definition, drum.upgrade);
});

test("operator queries retain the shared and personal counts of their input match", () => {
    const shared = operator("shared");
    const personal = operator("personal");
    const start = makeMatch({
        definition: { operatorPool: makePool([shared], 1) },
        personalPool: makePool([personal], 2),
    });
    const before = pool.operators(start, 0);
    const held = acquireChess(start, 0, personal, "NORMAL");
    const depleted = acquireChess(held, 1, shared, "NORMAL");

    assert.deepEqual(before.toArray(), [
        { definition: shared, remaining: 1 },
        { definition: personal, remaining: 2 },
    ]);
    assert.deepEqual(pool.operators(depleted, 0).toArray(), [
        { definition: personal, remaining: 1 },
    ]);
    assert.deepEqual(pool.operators(depleted, 1).toArray(), [
        { definition: personal, remaining: 2 },
    ]);
});

test("a filtered draw replays without reserving copies or advancing another player's RNG", () => {
    const shared = operator("shared");
    const personal = operator("personal");
    const start = makeMatch({
        definition: { operatorPool: makePool([shared, operator("other", { tier: 2 })], 1) },
        personalPool: makePool([personal], 2),
    });
    const view = pool.operators(start, 1).filter(({ definition }) => definition.tier === 1);
    const combined = view.concat(() => pool.view(start.players[1].personalPool));
    const draw = pool.draw(start, 1, combined, 5);
    assert.equal(draw.value.length, 3);
    assert.equal(draw.value.filter((unit) => unit === shared).length, 1);
    assert.equal(draw.value.filter((unit) => unit === personal).length, 2);
    assert.deepEqual(pool.draw(start, 1, combined, 5), draw);
    assert.notEqual(draw.state.players[1].rngState, start.players[1].rngState);
    assert.equal(draw.state.players[0].rngState, start.players[0].rngState);
    assert.deepEqual(pool.operators(draw.state, 1).toArray(), pool.operators(start, 1).toArray());

    assert.deepEqual(pool.draw(start, 1, view, 0), { state: start, value: [] });
    assert.deepEqual(
        pool.draw(
            start,
            1,
            view.filter(() => false),
            1,
        ),
        { state: start, value: [] },
    );
});

test("another player taking one copy changes the draw weight without exhausting the operator", () => {
    const a = operator("A");
    const b = operator("B");
    const start = makeMatch({ seed: 4, definition: { operatorPool: makePool([a, b], 2) } });
    const held = acquireChess(start, 1, a, "NORMAL");

    // 同一次随机取值介于 1/3 与 1/2 之间。
    assert.equal(pool.draw(start, 0, pool.operators(start, 0), 1).value[0], a);
    assert.equal(pool.draw(held, 0, pool.operators(held, 0), 1).value[0], b);
});
