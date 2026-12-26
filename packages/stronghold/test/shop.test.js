import assert from "node:assert/strict";
import { test } from "node:test";
import {
    discountUpgrade,
    drawPromotionOptions,
    grantRefreshes,
    grantShopBenefit,
    lockFormation,
    openingShop,
    purchase,
    quotePurchase,
    quoteRefresh,
    quoteUpgrade,
    refreshByCommand,
    refreshShop,
    replaceOffer,
    replenish,
    rerollOffer,
    setShopFrozen,
    settleBatch,
    takeOffer,
    upgradeShop,
} from "arkbattle-stronghold/core";
import { buy, makeMatch, offer, operator, victory } from "./helpers.js";

const levels = [
    { operatorSlots: 2, equipmentSlots: 0, upgradePrice: 5 },
    { operatorSlots: 3, equipmentSlots: 0, upgradePrice: 8 },
    { operatorSlots: 3, equipmentSlots: 0, upgradePrice: null },
];

function stocked(roster, shop = {}, strategy = { id: "default", command: null }) {
    const match = makeMatch({ roster, definition: { shop: { levels, ...shop } }, strategy });
    return replenish(match, 0);
}

function ids(match) {
    return match.players[0].shop.slots.map((item) => item?.product.definition.id);
}

test("a new listing of the same template invalidates a serialized purchase quote", () => {
    const unit = operator("A");
    const match = stocked([unit]);
    const quote = JSON.parse(JSON.stringify(quotePurchase(match, 0, 0)));
    const refresh = quoteRefresh(match, 0);
    const next = refreshShop(match, 0, refresh);
    assert.equal(refreshShop(next, 0, refresh), next);
    assert.equal(purchase(next, 0, quote), next);
    assert.equal(next.players[0].roundStats.spent, 1);
    assert.equal(next.players[0].roundStats.purchases, 0);
    assert.equal(next.players[1], match.players[1]);
    assert.deepEqual(refreshShop(match, 0, refresh), next);

    const rerolled = rerollOffer(match, 0, quote.offer);
    assert.equal(purchase(rerolled, 0, quote), rerolled);
    assert.equal(rerolled.players[0].shop.slots[1], match.players[0].shop.slots[1]);
    const id = rerolled.players[0].shop.slots[0].id;
    const replaced = replaceOffer(rerolled, 0, id, offer(unit, quote.price));
    assert.equal(replaceOffer(replaced, 0, id, null), replaced);
    const removed = replaceOffer(replaced, 0, replaced.players[0].shop.slots[0].id, null);
    assert.equal(removed.players[0].shop.slots[0], null);
    assert.deepEqual(removed.players[0].roundStats, match.players[0].roundStats);
    const taken = takeOffer(match, 0, quote.offer);
    assert.equal(takeOffer(taken, 0, quote.offer), taken);
    assert.equal(taken.players[0].roundStats.acquired, 1);
    assert.equal(taken.players[0].roundStats.purchases, 0);
    assert.equal(taken.players[0].roundStats.spent, 0);
});

test("fixed price precedes discounts and finite benefits are spent before delivery", () => {
    const upgraded = { id: "advanced", upgrade: null };
    const item = { id: "basic", upgrade: upgraded };
    const strategy = {
        id: "pricing",
        command: null,
        contributions: {
            purchasePrice: [
                () => ({ type: "DISCOUNT", amount: 1, benefit: "voucher" }),
                () => ({ type: "PRICE", price: 1 }),
                () => ({ type: "UPGRADE", benefit: "quality" }),
            ],
        },
        hooks: {
            purchased: [
                {
                    invoke(match, context) {
                        const self = match.players[context.player];
                        assert.equal(context.offer.product.definition, item);
                        assert.equal(context.delivery.definition, upgraded);
                        assert.equal(self.inventory.equipment[0].definition, upgraded);
                        assert.equal(self.shop.benefits.size, 0);
                        return match;
                    },
                },
            ],
        },
    };
    const match = makeMatch({ slots: [offer(item, 4), offer(item, 4)], strategy });
    const discounted = grantShopBenefit(match, 0, "voucher");
    const ready = grantShopBenefit(discounted, 0, "quality");
    const quote = quotePurchase(ready, 0, 0);
    assert.equal(quote.price, 0);
    assert.equal(quote.deliveryId, upgraded.id);
    assert.deepEqual(quotePurchase(ready, 0, 0), quote);
    assert.equal(purchase(ready, 0, quotePurchase(discounted, 0, 0)), ready);
    assert.equal(purchase(ready, 0, { ...quote, benefits: [] }), ready);
    const bought = purchase(ready, 0, JSON.parse(JSON.stringify(quote)));
    assert.equal(bought.players[0].roundStats.purchases, 1);
    assert.equal(bought.players[0].roundStats.spent, 0);
    assert.equal(quotePurchase(bought, 0, 1).price, 1);
});

test("a possible immediate merge cannot bypass the free slot check", () => {
    const item = { id: "item", upgrade: { id: "advanced", upgrade: null } };
    const unit = operator("A", {
        promotion: { count: 2, target: operator("A+", { isGolden: true }) },
    });
    const start = makeMatch({
        definition: { benchSize: 1, equipmentSlots: 1 },
        slots: [offer(unit), offer(unit), offer(item), offer(item)],
    });
    const full = buy(buy(start, 0), 2);
    for (const slot of [1, 3]) {
        assert.equal(quotePurchase(full, 0, slot), null);
        assert.equal(purchase(full, 0, quotePurchase(start, 0, slot)), full);
    }
});

test("free manual refresh consumes the old use before the hook and preserves a frozen listing", () => {
    const strategy = {
        id: "refund",
        command: null,
        hooks: {
            shopRefreshed: [
                {
                    accepts: (_, context) => context.manualNumber === 1,
                    invoke(match, context) {
                        assert.equal(context.free, true);
                        assert.equal(context.offers.length, 1);
                        assert.equal(match.players[0].shop.freeRefreshes, 0);
                        return grantRefreshes(match, 0, 1);
                    },
                },
            ],
        },
    };
    const match = stocked([operator("A")], { retainFrozenOnRefresh: true }, strategy);
    const frozen = setShopFrozen(match, 0, true, match.players[0].shop.slots[0].id);
    const ready = grantRefreshes(frozen, 0, 1);
    const first = refreshShop(ready, 0, quoteRefresh(ready, 0));
    assert.equal(first.players[0].shop.slots[0], ready.players[0].shop.slots[0]);
    assert.equal(first.players[0].shop.freeRefreshes, 1);
    assert.equal(first.players[0].roundStats.manualRefreshes, 1);
    const command = refreshByCommand(first, 0);
    assert.equal(command.players[0].roundStats.manualRefreshes, 1);
    assert.equal(command.players[0].shop.freeRefreshes, 1);
    const special = grantRefreshes(command, 0, 1, "SPECIAL");
    const second = refreshShop(special, 0, quoteRefresh(special, 0, "SPECIAL"));
    assert.equal(second.players[0].shop.specialRefreshes, 0);
    assert.equal(second.players[0].shop.freeRefreshes, 1);
    assert.equal(second.players[0].roundStats.refreshes, 3);
    assert.equal(second.players[0].roundStats.spent, 0);
});

test("overlapping guarantees precede preferences and cannot force extra above-level offers", () => {
    const a = operator("A");
    const b = operator("B");
    const higher = operator("C", { tier: 2 });
    const match = stocked([a, b, higher]);
    const high = {
        type: "GUARANTEE",
        count: 1,
        allowNextTier: true,
        matches: (p) => p.definition === higher,
    };
    const prefer = { type: "PREFER", matches: (p) => p.definition === a };
    const overlap = { type: "GUARANTEE", count: 2, matches: (p) => p.definition !== a };
    assert.deepEqual(ids(refreshByCommand(match, 0, [prefer, high, overlap])).sort(), ["B", "C"]);
    assert.deepEqual(ids(refreshByCommand(match, 0, [prefer, high])), ["A", "C"]);
    assert.deepEqual(ids(refreshByCommand(match, 0, [prefer])), ["A", "A"]);
    const conflict = { type: "FILTER", matches: (p) => p.definition !== higher };
    assert.equal(refreshByCommand(match, 0, [high, conflict]), match);
});

test("failed manual guarantees preserve the random stream and the next targeted use", () => {
    const strategy = {
        id: "target",
        command: null,
        contributions: {
            refresh: [
                (_, context) =>
                    context.reason === "MANUAL"
                        ? [{ type: "GUARANTEE", count: 2, benefit: "pair", matches: () => true }]
                        : [],
            ],
        },
    };
    const match = grantShopBenefit(
        stocked([operator("A")], { retainFrozenOnRefresh: true }, strategy),
        0,
        "pair",
    );
    const quote = quoteRefresh(match, 0);
    const frozen = setShopFrozen(match, 0, true, match.players[0].shop.slots[0].id);
    assert.equal(quoteRefresh(frozen, 0), null);
    assert.equal(refreshShop(frozen, 0, quote), frozen);
    const thawed = setShopFrozen(frozen, 0, false);
    const next = refreshShop(thawed, 0, quote);
    assert.deepEqual(next, refreshShop(match, 0, quote));
    assert.equal(next.players[0].shop.benefits.has("pair"), false);
});

test("round refill uses a later tier allowance to honor the first guarantee", () => {
    const a = operator("A");
    const b = operator("B", { tier: 2 });
    function guarantee(unit, benefit) {
        return { type: "GUARANTEE", count: 1, benefit, matches: (p) => p.definition === unit };
    }
    const strategy = {
        id: "priority",
        command: null,
        contributions: {
            refresh: [
                () => [
                    guarantee(b, "first"),
                    guarantee(a, "conflict"),
                    { ...guarantee(b, "higher"), allowNextTier: true },
                ],
            ],
        },
    };
    function nextRound(match) {
        const locked = lockFormation(match, match.round, "TIMEOUT");
        return settleBatch(locked, victory(locked));
    }
    const shop = { levels: [{ operatorSlots: 1, equipmentSlots: 0, upgradePrice: null }] };
    let match = stocked([a, b], shop, strategy);
    for (const benefit of ["first", "conflict", "higher"]) {
        match = grantShopBenefit(match, 0, benefit);
    }
    const second = nextRound(match);
    assert.deepEqual(ids(second), ["B"]);
    assert.deepEqual([...second.players[0].shop.benefits], [["conflict", 1]]);
    const third = nextRound(second);
    assert.deepEqual(ids(third), ["A"]);
    assert.equal(third.players[0].shop.benefits.size, 0);
});

test("opening, retention, natural discounts and level changes have separate boundaries", () => {
    const shop = openingShop({});
    assert.equal(shop.slots.length, 4);
    assert.equal(shop.upgradePrice, 5);
    const first = stocked([operator("A")], { stockOnUpgrade: true });
    assert.equal(first.players[0].shop.upgradePrice, 5);
    const saved = first.players[0].shop.slots[0];
    const frozen = setShopFrozen(first, 0, true, saved.id);
    const next = replenish({ ...frozen, round: 2 }, 0);
    assert.equal(next.players[0].shop.slots[0].id, saved.id);
    assert.equal(next.players[0].shop.slots[0].frozen, false);
    assert.notEqual(next.players[0].shop.slots[1].id, first.players[0].shop.slots[1].id);
    assert.equal(next.players[0].shop.upgradePrice, 4);
    const reduced = discountUpgrade(next, 0, 4, "once");
    assert.equal(discountUpgrade(reduced, 0, 4, "once"), reduced);
    assert.equal(upgradeShop(reduced, 0, quoteUpgrade(next, 0)), reduced);
    const up = upgradeShop(reduced, 0, quoteUpgrade(reduced, 0));
    assert.equal(up.players[0].shop.slots[0], next.players[0].shop.slots[0]);
    assert.equal(up.players[0].shop.slots[2].price, 2);
    assert.equal(up.players[0].shop.upgradePrice, 8);
    const second = discountUpgrade(up, 0, 2, "once");
    const max = upgradeShop(second, 0, quoteUpgrade(second, 0));
    assert.equal(max.players[0].roundStats.spent, 6);
    assert.equal(quoteUpgrade(max, 0), null);
});

test("promotion candidates are distinct normal templates exactly one tier higher", () => {
    const roster = ["A", "B", "C", "D"].map((id) => operator(id, { tier: 2 }));
    roster.push(operator("gold", { tier: 2, isGolden: true }), operator("base"));
    const match = stocked(roster, { disabledOperators: new Set(["D"]) });
    const draw = drawPromotionOptions(match, 0);
    assert.deepEqual(draw.value.map((item) => item.id).sort(), ["A", "B", "C"]);
    assert.deepEqual(drawPromotionOptions(match, 0), draw);
    assert.notEqual(draw.state.players[0].rngState, match.players[0].rngState);
    assert.equal(draw.state.players[1], match.players[1]);
});
