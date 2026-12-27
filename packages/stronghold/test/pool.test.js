import assert from "node:assert/strict";
import { test } from "node:test";
import {
    acquireChess,
    acquireEquipment,
    availableOperators,
    purchase,
    quotePurchase,
    quoteRefresh,
    refreshShop,
    remaining,
    sellChess,
} from "arkbattle-stronghold/core";
import { equipment, makeMatch, opening, operator, pool } from "./helpers.js";

test("two shops can sell the last copy and new rolls wait until the excess is returned", () => {
    const unit = operator("shared");
    const start = opening({
        definition: {
            operatorPool: pool([unit], 1),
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
    const start = makeMatch({ personalPool: pool([unit], 3) });
    const first = acquireChess(start, 0, unit, "NORMAL");
    const merged = acquireChess(first, 0, unit, "NORMAL");

    assert.deepEqual(availableOperators(merged, 0), []);
    assert.equal(remaining(merged.players[1].personalPool, unit), 3);

    const [elite] = merged.players[0].inventory.chess.values();
    const sold = sellChess(merged, 0, elite.id);
    assert.equal(remaining(sold.players[0].personalPool, unit), 3);
});

test("merging a gift with a drawn item releases only the drawn copy before the merge hook", () => {
    const drum = equipment("drum", { upgrade: equipment("gold") });
    const start = makeMatch({
        definition: { equipmentPool: pool([drum], 2) },
        strategy: {
            id: "check",
            initialCommand: null,
            hooks: {
                equipmentMerged: [
                    {
                        invoke: (match) => {
                            assert.equal(remaining(match.equipmentPool, drum), 1);
                            return match;
                        },
                    },
                ],
            },
        },
    });
    const held = acquireEquipment(start, 1, drum, "POOL");
    const drawn = acquireEquipment(held, 0, drum, "POOL");
    assert.equal(remaining(drawn.equipmentPool, drum), 0);
    const merged = acquireEquipment(drawn, 0, drum, "GRANT");
    assert.equal(merged.players[0].inventory.equipment[0].definition, drum.upgrade);
});
