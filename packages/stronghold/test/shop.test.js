import assert from "node:assert/strict";
import { test } from "node:test";
import {
    credit,
    discountUpgrade,
    grantRefreshes,
    grantShopBenefit,
    lockFormation,
    purchase,
    quotePurchase,
    quoteRefresh,
    quoteUpgrade,
    canRefreshByRule,
    quoteCommand,
    useCommand,
    refreshByRule,
    refreshShop,
    replaceOffer,
    rerollOffer,
    setShopFrozen,
    settleBatch,
    takeOffer,
    upgradeShop,
} from "arkbattle-stronghold/core";
import { operatorPrices } from "arkbattle-stronghold/content";
import { buy, equipment, makeMatch, offer, opening, operator, pool, victory } from "./helpers.js";

const levels = [
    { operatorSlots: 2, equipmentSlots: 0, upgradePrice: 5 },
    { operatorSlots: 3, equipmentSlots: 0, upgradePrice: 8 },
    { operatorSlots: 3, equipmentSlots: 0, upgradePrice: null },
];

function stocked(units, shop = {}, strategy) {
    return opening({
        definition: {
            operatorPool: pool(units),
            shop: {
                levels,
                operatorPrices: new Map(units.map((unit) => [unit, operatorPrices[unit.tier]])),
                ...shop,
            },
        },
        strategy,
        funds: 10,
        players: 2,
    });
}

function ids(match) {
    return match.players[0].shop.operators.map((item) => item?.definition.normal.id);
}

function nextRound(match) {
    const locked = lockFormation(match, match.round, "TIMEOUT");
    return settleBatch(locked, victory(locked));
}

test("a listing belongs to one seat and expires even when the same template is drawn", () => {
    const match = stocked([operator("A")]);
    const quote = JSON.parse(
        JSON.stringify(
            quotePurchase(match, match.players[0].ref, match.players[0].shop.operators[0].id),
        ),
    );
    const refresh = quoteRefresh(match, match.players[0].ref, "MANUAL");
    assert.equal(purchase(match, match.players[1].ref, quote), match);
    assert.equal(refreshShop(match, match.players[1].ref, refresh), match);
    assert.equal(
        upgradeShop(match, match.players[1].ref, quoteUpgrade(match, match.players[0].ref)),
        match,
    );
    const next = refreshShop(match, match.players[0].ref, refresh);
    assert.equal(refreshShop(next, next.players[0].ref, refresh), next);
    assert.equal(purchase(next, next.players[0].ref, quote), next);
    assert.equal(next.players[0].roundStats.spent, 1);
    assert.equal(next.players[0].roundStats.purchases, 0);
    assert.equal(next.players[1], match.players[1]);
    assert.deepEqual(refreshShop(match, match.players[0].ref, refresh), next);

    const rerolled = rerollOffer(match, match.players[0].ref, quote.offer, []);
    assert.equal(purchase(rerolled, rerolled.players[0].ref, quote), rerolled);
    assert.equal(rerolled.players[0].shop.operators[1], match.players[0].shop.operators[1]);
    assert.deepEqual(rerolled.players[0].roundStats, match.players[0].roundStats);
    const removed = replaceOffer(match, match.players[0].ref, quote.offer, null);
    assert.equal(removed.players[0].shop.operators[0], null);
    assert.equal(refreshShop(removed, removed.players[0].ref, refresh), removed);
});

test("unpriced operators allow targeted replacement and taking without paid refresh", () => {
    const a = operator("A");
    const b = operator("B");
    const match = makeMatch({
        definition: { operatorPool: pool([a, b]) },
        shop: { operators: [offer(a, 2)] },
    });
    assert.equal(quoteRefresh(match, match.players[0].ref, "MANUAL"), null);
    assert.equal(quoteUpgrade(match, match.players[0].ref), null);
    const quote = quotePurchase(match, match.players[0].ref, match.players[0].shop.operators[0].id);
    const replaced = replaceOffer(match, match.players[0].ref, quote.offer, offer(b, 2));
    assert.equal(replaceOffer(replaced, replaced.players[0].ref, quote.offer, null), replaced);
    const id = replaced.players[0].shop.operators[0].id;
    const taken = takeOffer(replaced, replaced.players[0].ref, id);
    assert.equal(takeOffer(taken, taken.players[0].ref, id), taken);
    assert.equal(taken.players[0].roundStats.acquired, 1);
    assert.equal(taken.players[0].roundStats.purchases, 0);
    assert.equal(taken.players[0].roundStats.spent, 0);
});

test("each applied discount reserves a use before gain, then purchase observes the delivered version", () => {
    const unit = operator("basic", { golden: { id: "elite", requiredCopies: 2 } });
    const discount = () => ({ type: "DISCOUNT", amount: 1, minimum: 0, benefit: "voucher" });
    const strategy = {
        id: "pricing",
        initialCommand: null,
        contributions: {
            purchase: [
                discount,
                () => ({ type: "PRICE", price: 2, benefit: null }),
                discount,
                () => ({ type: "UPGRADE", benefit: "quality" }),
            ],
        },
        hooks: {
            operatorGained: [
                {
                    invoke(match, { player, chess }) {
                        const self = match.players[player.index];
                        assert.equal(chess.form, unit.golden);
                        assert.equal(self.shop.operators[0], null);
                        assert.equal(self.shop.benefits.size, 0);
                        assert.equal(self.roundStats.purchases, 1);
                        return grantShopBenefit(match, player, "received", 1);
                    },
                },
            ],
            purchased: [
                {
                    invoke(match, context) {
                        assert.equal(context.delivery.form, "GOLDEN");
                        assert.equal(
                            match.players[context.player.index].shop.benefits.get("received"),
                            1,
                        );
                        return grantShopBenefit(match, context.player, "purchased", 1);
                    },
                },
            ],
        },
    };
    const match = makeMatch({ shop: { operators: [offer(unit, 4)] }, strategy });
    const offerId = match.players[0].shop.operators[0].id;
    const one = grantShopBenefit(match, match.players[0].ref, "voucher", 1);
    assert.equal(quotePurchase(one, one.players[0].ref, offerId).price, 1);
    const two = grantShopBenefit(one, one.players[0].ref, "voucher", 1);
    const ready = grantShopBenefit(two, two.players[0].ref, "quality", 1);
    const quote = quotePurchase(ready, ready.players[0].ref, offerId);
    assert.equal(quote.price, 0);
    assert.equal(quote.deliveryId, unit.golden.id);
    assert.equal(
        purchase(ready, ready.players[0].ref, { ...quote, deliveryId: unit.normal.id }),
        ready,
    );
    assert.deepEqual(quote.benefits, ["voucher", "voucher", "quality"]);
    assert.equal(
        purchase(ready, ready.players[0].ref, { ...quote, benefits: ["voucher", "quality"] }),
        ready,
    );
    const bought = purchase(ready, ready.players[0].ref, JSON.parse(JSON.stringify(quote)));
    assert.equal(bought.players[0].shop.benefits.get("purchased"), 1);
    assert.equal(bought.players[0].roundStats.spent, 0);
});

test("a possible immediate merge cannot bypass the free slot check", () => {
    const item = equipment("item", { upgrade: equipment("advanced") });
    const unit = operator("A", {
        golden: { id: "A+", requiredCopies: 2 },
    });
    const start = makeMatch({
        definition: { benchSize: 1, equipmentSlots: 1 },
        shop: { operators: [offer(unit), offer(unit)], equipment: [offer(item), offer(item)] },
    });
    const { operators, equipment: items } = start.players[0].shop;
    const full = buy(buy(start, operators[0].id), items[0].id);
    for (const { id } of [operators[1], items[1]]) {
        assert.equal(quotePurchase(full, full.players[0].ref, id), null);
        assert.equal(
            purchase(full, full.players[0].ref, quotePurchase(start, start.players[0].ref, id)),
            full,
        );
    }
});

test("free manual refresh consumes the old use before the hook and preserves a frozen listing", () => {
    const strategy = {
        id: "refund",
        initialCommand: null,
        hooks: {
            shopRefreshed: [
                {
                    accepts: (_, context) => context.manualNumber === 1,
                    invoke(match, context) {
                        assert.equal(context.useFreeRefresh, true);
                        assert.equal(context.offers.length, 1);
                        assert.equal(match.players[0].shop.freeRefreshes, 0);
                        return grantRefreshes(match, match.players[0].ref, 1, "FREE");
                    },
                },
            ],
        },
    };
    const match = stocked([operator("A")], { retainFrozenOnRefresh: true }, strategy);
    const frozen = setShopFrozen(
        match,
        match.players[0].ref,
        true,
        match.players[0].shop.operators[0].id,
    );
    const ready = grantRefreshes(frozen, frozen.players[0].ref, 1, "FREE");
    const first = refreshShop(
        ready,
        ready.players[0].ref,
        quoteRefresh(ready, ready.players[0].ref, "MANUAL"),
    );
    assert.equal(first.players[0].shop.operators[0], ready.players[0].shop.operators[0]);
    assert.equal(first.players[0].shop.freeRefreshes, 1);
    assert.equal(first.players[0].roundStats.manualRefreshes, 1);
    const command = refreshByRule(first, first.players[0].ref, []);
    assert.equal(command.players[0].roundStats.manualRefreshes, 1);
    assert.equal(command.players[0].shop.freeRefreshes, 1);
    const special = grantRefreshes(command, command.players[0].ref, 1, "SPECIAL");
    const second = refreshShop(
        special,
        special.players[0].ref,
        quoteRefresh(special, special.players[0].ref, "SPECIAL"),
    );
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
        id: "higher",
        type: "GUARANTEE",
        count: 1,
        benefit: null,
        allowNextTier: true,
        matches: (p) => p === higher,
    };
    const prefer = {
        id: "A",
        type: "PREFER",
        count: 2,
        benefit: null,
        matches: (p) => p === a,
    };
    const overlap = {
        id: "other",
        type: "GUARANTEE",
        count: 2,
        benefit: null,
        allowNextTier: false,
        matches: (p) => p !== a,
    };
    assert.deepEqual(
        ids(refreshByRule(match, match.players[0].ref, [prefer, high, overlap])).sort(),
        ["B", "C"],
    );
    assert.deepEqual(ids(refreshByRule(match, match.players[0].ref, [prefer, high])), ["A", "C"]);
    const conflict = {
        id: "not-higher",
        type: "FILTER",
        benefit: null,
        matches: (p) => p !== higher,
    };
    assert.equal(refreshByRule(match, match.players[0].ref, [high, conflict]), null);
});

test("a restricted refill leaves excess slots empty without reserving the available copies", () => {
    const unit = operator("A");
    const other = operator("B");
    const match = opening({
        definition: {
            operatorPool: pool([unit, other], 2),
            shop: {
                levels: [{ operatorSlots: 3, equipmentSlots: 0, upgradePrice: null }],
                operatorPrices: new Map([
                    [unit, 2],
                    [other, 2],
                ]),
            },
        },
    });
    const onlyA = {
        id: "only-a",
        type: "FILTER",
        benefit: null,
        matches: (product) => product === unit,
    };
    const first = refreshByRule(match, match.players[0].ref, [onlyA]);
    assert.deepEqual(ids(first), ["A", "A", undefined]);
    assert.deepEqual(ids(refreshByRule(first, first.players[0].ref, [onlyA])), ids(first));
});

test("a single remaining copy can satisfy only one slot of a guarantee", () => {
    const unit = operator("A");
    const other = operator("B");
    const match = opening({
        definition: {
            operatorPool: pool([unit, other], 1),
            shop: {
                levels,
                operatorPrices: new Map([
                    [unit, 2],
                    [other, 2],
                ]),
            },
        },
    });
    const pair = {
        id: "pair",
        type: "GUARANTEE",
        count: 2,
        benefit: null,
        allowNextTier: false,
        matches: (product) => product === unit,
    };
    assert.equal(canRefreshByRule(match, match.players[0].ref, [pair]), false);
    assert.equal(refreshByRule(match, match.players[0].ref, [pair]), null);

    const one = refreshByRule(match, match.players[0].ref, [{ ...pair, count: 1 }]);
    assert.deepEqual(ids(one).sort(), ["A", "B"]);
});

test("an unavailable rule refresh refuses the command before or after payment", () => {
    const requirements = [
        {
            id: "pair",
            type: "GUARANTEE",
            benefit: null,
            count: 2,
            allowNextTier: false,
            matches: () => true,
        },
    ];
    const initialCommand = {
        id: "pair",
        cost: 1,
        usage: { type: "ROUND", count: 1 },
        target: "NONE",
        duringRecruitment: false,
        accepts: (state, { player }) => canRefreshByRule(state, player, requirements),
        execute: (state, { player }) => refreshByRule(state, player, requirements),
    };
    const strategy = {
        id: "target",
        initialCommand,
        contributions: {
            refresh: [
                (state, { player }) =>
                    state.players[player.index].economy.funds === 0
                        ? [{ id: "no-funds", type: "FILTER", benefit: null, matches: () => false }]
                        : [],
            ],
        },
    };
    const unit = operator("A");
    const match = opening({
        funds: 1,
        strategy,
        definition: {
            operatorPool: pool([unit]),
            shop: { levels, operatorPrices: new Map([[unit, 2]]), retainFrozenOnRefresh: true },
        },
    });
    const quote = quoteCommand(match, match.players[0].ref, { type: "NONE" });
    const frozen = setShopFrozen(match, match.players[0].ref, true, null);
    assert.equal(useCommand(frozen, frozen.players[0].ref, quote), frozen);
    assert.equal(useCommand(match, match.players[0].ref, quote), match);
});

test("failed manual guarantees preserve the random stream and the next targeted use", () => {
    const strategy = {
        id: "target",
        initialCommand: null,
        contributions: {
            refresh: [
                (state, { player }) => [
                    {
                        id: "pair",
                        type: "GUARANTEE",
                        count: state.players[player.index].economy.funds > 10 ? 1 : 2,
                        allowNextTier: false,
                        benefit: "pair",
                        matches: () => true,
                    },
                ],
            ],
        },
    };
    const initial = stocked([operator("A")], { retainFrozenOnRefresh: true }, strategy);
    const match = grantShopBenefit(initial, initial.players[0].ref, "pair", 1);
    const quote = quoteRefresh(match, match.players[0].ref, "MANUAL");
    const weaker = credit(match, match.players[0].ref, 1);
    assert.equal(refreshShop(weaker, weaker.players[0].ref, quote), weaker);
    const frozen = setShopFrozen(
        match,
        match.players[0].ref,
        true,
        match.players[0].shop.operators[0].id,
    );
    assert.equal(quoteRefresh(frozen, frozen.players[0].ref, "MANUAL"), null);
    assert.equal(refreshShop(frozen, frozen.players[0].ref, quote), frozen);
    const thawed = setShopFrozen(frozen, frozen.players[0].ref, false, null);
    const next = refreshShop(thawed, thawed.players[0].ref, quote);
    assert.deepEqual(next, refreshShop(match, match.players[0].ref, quote));
    assert.equal(next.players[0].shop.benefits.has("pair"), false);
});

test("automatic refill can drop an impossible filter without admitting unpriced operators", () => {
    const unit = operator("A");
    const unpriced = operator("unpriced");
    const higher = operator("higher", { tier: 2 });
    const strategy = {
        id: "filter",
        initialCommand: null,
        contributions: {
            refresh: [
                () => [
                    {
                        id: "exclude-base",
                        type: "FILTER",
                        benefit: "target",
                        matches: (p) => p !== unit,
                    },
                    {
                        id: "higher-pair",
                        type: "GUARANTEE",
                        count: 2,
                        allowNextTier: true,
                        benefit: null,
                        matches: (p) => p === higher,
                    },
                ],
            ],
        },
    };
    const match = opening({
        strategy,
        definition: {
            operatorPool: new Map([
                [unit, 2],
                [higher, 1],
                [unpriced, 1],
            ]),
            shop: {
                levels,
                operatorPrices: new Map([
                    [unit, 2],
                    [higher, 3],
                ]),
            },
        },
    });
    const ready = grantShopBenefit(match, match.players[0].ref, "target", 1);
    assert.equal(quoteRefresh(ready, ready.players[0].ref, "MANUAL"), null);
    const next = nextRound(ready);
    assert.deepEqual(ids(next), ["A", "A"]);
    assert.equal(next.players[0].shop.benefits.get("target"), 1);
    assert.notEqual(next.players[0].shop.operators[0].id, ready.players[0].shop.operators[0].id);
});

test("restocking only equipment leaves an operator preference for the next draw", () => {
    const strategy = {
        id: "preferred",
        initialCommand: null,
        contributions: {
            refresh: [
                () => [
                    {
                        id: "operator",
                        type: "PREFER",
                        count: 1,
                        benefit: "priority",
                        matches: (product) => product.type === "OPERATOR",
                    },
                ],
            ],
        },
    };
    const unit = operator("a");
    const item = equipment("item");
    const start = opening({
        strategy,
        definition: {
            operatorPool: pool([unit]),
            equipmentPool: pool([item]),
            shop: {
                levels: [{ operatorSlots: 1, equipmentSlots: 1, upgradePrice: null }],
                operatorPrices: new Map([[unit, 2]]),
                equipmentPrices: new Map([[item, 1]]),
            },
        },
    });
    const quote = quotePurchase(start, start.players[0].ref, start.players[0].shop.operators[0].id);
    const frozen = setShopFrozen(start, start.players[0].ref, true, quote.offer);
    const next = nextRound(grantShopBenefit(frozen, frozen.players[0].ref, "priority", 1));
    assert.equal(purchase(next, next.players[0].ref, quote), next);
    assert.equal(next.players[0].shop.benefits.get("priority"), 1);
    assert.equal(nextRound(next).players[0].shop.benefits.has("priority"), false);
});

test("round refill uses a later tier allowance to honor the first guarantee", () => {
    const a = operator("A");
    const b = operator("B", { tier: 2 });
    function guarantee(unit, benefit, allowNextTier) {
        return {
            id: unit.normal.id,
            type: "GUARANTEE",
            count: 1,
            benefit,
            allowNextTier,
            matches: (p) => p === unit,
        };
    }
    const strategy = {
        id: "priority",
        initialCommand: null,
        contributions: {
            refresh: [
                () => [
                    guarantee(b, "first", false),
                    guarantee(a, "conflict", false),
                    guarantee(b, "higher", true),
                ],
            ],
        },
    };
    const shop = { levels: [{ operatorSlots: 1, equipmentSlots: 0, upgradePrice: null }] };
    let match = stocked([a, b], shop, strategy);
    for (const benefit of ["first", "conflict", "higher"]) {
        match = grantShopBenefit(match, match.players[0].ref, benefit, 1);
    }
    const second = nextRound(match);
    assert.deepEqual(ids(second), ["B"]);
    assert.deepEqual([...second.players[0].shop.benefits], [["conflict", 1]]);
    const third = nextRound(second);
    assert.deepEqual(ids(third), ["A"]);
    assert.equal(third.players[0].shop.benefits.size, 0);
});

test("initial stock allows short rows but rejects excess and misplaced offers", () => {
    const unit = operator("A");
    const definition = { operatorPool: pool([unit]), shop: { levels } };
    const frozen = { ...offer(unit), frozen: true };
    const initial = makeMatch({ definition, shop: { operators: [frozen], upgradePrice: 3 } });
    assert.equal(initial.players[0].shop.operators[1], null);
    assert.equal(quoteUpgrade(initial, initial.players[0].ref).price, 3);
    assert.throws(
        () => makeMatch({ definition, shop: { operators: [null, null, frozen] } }),
        RangeError,
    );
    assert.throws(
        () => makeMatch({ definition, shop: { operators: [offer(equipment("item"))] } }),
        RangeError,
    );
    assert.throws(() => makeMatch({ definition, shop: { upgradePrice: 6 } }), RangeError);
});

test("round retention and discounts end independently at the next upgrade", () => {
    const unit = operator("A");
    const item = equipment("item");
    const first = opening({
        definition: {
            operatorPool: pool([unit]),
            equipmentPool: pool([item]),
            shop: {
                levels: levels.map((level) => ({ ...level, equipmentSlots: 1 })),
                stockOnUpgrade: true,
                operatorPrices: new Map([[unit, 2]]),
                equipmentPrices: new Map([[item, 1]]),
                upgradeDiscount: 2,
            },
        },
        funds: 10,
    });
    assert.equal(first.players[0].shop.upgradePrice, 5);
    const saved = first.players[0].shop.operators[0];
    const frozen = setShopFrozen(first, first.players[0].ref, true, saved.id);
    const next = nextRound(frozen);
    assert.equal(next.players[0].shop.operators[0].id, saved.id);
    assert.equal(next.players[0].shop.operators[0].frozen, false);
    assert.notEqual(next.players[0].shop.operators[1].id, first.players[0].shop.operators[1].id);
    assert.equal(next.players[0].shop.upgradePrice, 3);
    const reduced = discountUpgrade(next, next.players[0].ref, 4);
    assert.equal(quoteUpgrade(reduced, reduced.players[0].ref).price, 0);
    assert.equal(
        upgradeShop(reduced, reduced.players[0].ref, quoteUpgrade(next, next.players[0].ref)),
        reduced,
    );
    const up = upgradeShop(
        reduced,
        reduced.players[0].ref,
        quoteUpgrade(reduced, reduced.players[0].ref),
    );
    assert.equal(up.players[0].shop.operators[0], next.players[0].shop.operators[0]);
    assert.equal(up.players[0].shop.operators[2].price, 2);
    assert.equal(up.players[0].shop.upgradePrice, 8);
    const second = discountUpgrade(up, up.players[0].ref, 2);
    const max = upgradeShop(
        second,
        second.players[0].ref,
        quoteUpgrade(second, second.players[0].ref),
    );
    assert.equal(max.players[0].roundStats.spent, 6);
    assert.equal(quoteUpgrade(max, max.players[0].ref), null);
});

test("promotion samples distinct eligible templates one tier higher", () => {
    const base = operator("base", {
        golden: { id: "elite", requiredCopies: 2 },
    });
    const candidates = ["A", "B", "C"].map((id) => operator(id, { tier: 2 }));
    const match = opening({
        definition: {
            operatorPool: pool([base, ...candidates]),
            promotionOptions: 2,
            shop: { levels, operatorPrices: new Map([[base, 2]]) },
        },
    });
    const [first, second] = match.players[0].shop.operators;
    const promoted = buy(buy(match, first.id), second.id);
    const [choice] = promoted.players[0].choices;
    const ids = choice.options.map((item) => item.id);
    assert.equal(ids.length, 2);
    assert.equal(new Set(ids).size, 2);
    assert.ok(ids.every((id) => candidates.some((candidate) => candidate.normal.id === id)));
    assert.notEqual(promoted.players[0].rngState, match.players[0].rngState);
    assert.equal(promoted.players[1], match.players[1]);
});
