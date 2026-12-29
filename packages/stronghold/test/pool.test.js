import assert from "node:assert/strict";
import { test } from "node:test";
import {
    acquireChess,
    acquireEquipment,
    equipmentMerged,
    pool,
    shop,
    sellChess,
} from "arkbattle-stronghold/core";
import {
    equipment,
    makeMatch,
    operator,
    pool as makePool,
    normal,
    notify,
    buy,
} from "./helpers.js";

test("two shops can sell the last copy and new rolls wait until the excess is returned", () => {
    const unit = operator("shared");
    const start = makeMatch({
        definition: {
            operatorPool: makePool([unit], 1),
            shop: {
                levels: [{ operatorSlots: 1, equipmentSlots: 0, upgradePrice: null }],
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

test("a two-copy promotion occupies three personal copies until the elite is sold", () => {
    const unit = operator("base", { golden: { id: "elite", requiredCopies: 2 } });
    const start = makeMatch({ personalPool: makePool([unit], 3) });
    const first = acquireChess(start, start.players[0].ref, normal(unit));
    const merged = acquireChess(first, first.players[0].ref, normal(unit));

    assert.deepEqual(pool.operators(merged, merged.players[0].ref).toArray(), []);
    assert.equal(pool.remaining(merged.players[1].personalPool, unit), 3);

    const [elite] = merged.players[0].board.chess.values();
    const sold = sellChess(merged, merged.players[0].ref, elite.ref.id);
    assert.equal(pool.remaining(sold.players[0].personalPool, unit), 3);
});

test("merging a gift with a drawn item releases only the drawn copy before the merge hook", () => {
    const drum = equipment("drum", { golden: { id: "gold" } });
    const start = makeMatch({
        definition: { equipmentPool: makePool([drum], 2) },
        strategy: {
            id: "check",
            initialCommand: null,
            initialize: (self) => ({
                ...self,
                hooks: self.hooks.set(
                    equipmentMerged,
                    notify("check-pool", (match) => {
                        assert.equal(pool.remaining(match.equipmentPool, drum), 1);
                        return match;
                    }),
                ),
            }),
        },
    });
    const held = acquireEquipment(start, start.players[1].ref, normal(drum), "POOL");
    const drawn = acquireEquipment(held, held.players[0].ref, normal(drum), "POOL");
    assert.equal(pool.remaining(drawn.equipmentPool, drum), 0);
    const merged = acquireEquipment(drawn, drawn.players[0].ref, normal(drum), "GRANT");
    assert.equal(merged.players[0].board.backpack[0].get(merged).form, drum.golden);
});

test("operator queries retain the shared and personal counts of their input match", () => {
    const shared = operator("shared");
    const personal = operator("personal");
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

test("a filtered draw replays without reserving copies or advancing another player's RNG", () => {
    const shared = operator("shared");
    const personal = operator("personal");
    const start = makeMatch({
        definition: { operatorPool: makePool([shared, operator("other", { tier: 2 })], 1) },
        personalPool: makePool([personal], 2),
    });
    const view = pool
        .operators(start, start.players[1].ref)
        .filter(({ definition }) => definition.tier === 1);
    const draw = pool.draw(start, start.players[1].ref, view, 5);
    assert.equal(draw.value.length, 3);
    assert.equal(draw.value.filter((unit) => unit === shared).length, 1);
    assert.equal(draw.value.filter((unit) => unit === personal).length, 2);
    assert.deepEqual(pool.draw(start, start.players[1].ref, view, 5), draw);
    assert.notEqual(draw.state.players[1].rngState, start.players[1].rngState);
    assert.equal(draw.state.players[0].rngState, start.players[0].rngState);
    assert.deepEqual(
        pool.operators(draw.state, draw.state.players[1].ref).toArray(),
        pool.operators(start, start.players[1].ref).toArray(),
    );

    assert.deepEqual(pool.draw(start, start.players[1].ref, view, 0), { state: start, value: [] });
    assert.deepEqual(
        pool.draw(
            start,
            start.players[1].ref,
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
    const held = acquireChess(start, start.players[1].ref, normal(a));

    // 同一次随机取值介于 1/3 与 1/2 之间。
    assert.equal(
        pool.draw(start, start.players[0].ref, pool.operators(start, start.players[0].ref), 1)
            .value[0],
        a,
    );
    assert.equal(
        pool.draw(held, held.players[0].ref, pool.operators(held, held.players[0].ref), 1).value[0],
        b,
    );
});
