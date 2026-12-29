import assert from "node:assert/strict";
import { test } from "node:test";
import {
    acquireChess,
    installPlayerEffect,
    lockFormation,
    operatorGained,
    pool,
    quoteCommand,
    removePlayerEffect,
    settleBatch,
    shop,
    useCommand,
} from "arkbattle-stronghold/core";
import {
    buy,
    effect,
    equipment,
    golden,
    makeMatch,
    normal,
    notify,
    operator,
    pool as copies,
    slot,
    victory,
} from "./helpers.js";

const left = { row: "operators", index: 0 };
const right = { row: "operators", index: 1 };
const gear = { row: "equipment", index: 0 };

const discount = { applies: () => true, override: null, discount: 1 };

const nextEquipmentDiscount = effect("next-equipment", {
    onEnable(self, { id }) {
        const source = `next-equipment:${id}`;
        const applies = (_, { product }) => !shop.isOperator(product);
        self = shop.setPurchasePriceContribution(self, {
            id: source,
            group: null,
            value: { ...discount, applies },
        });
        const hooks = self.hooks.set(
            shop.purchased,
            notify(source, (match, { player }) => removePlayerEffect(match, player, id), applies),
        );
        return { ...self, hooks };
    },
    onDisable(self, { id }) {
        const source = `next-equipment:${id}`;
        self = shop.removePurchasePriceContribution(self, source);
        return { ...self, hooks: self.hooks.remove(shop.purchased, source) };
    },
});

const upgradeDelivery = effect("upgrade", {
    onEnable(self, { id }) {
        return {
            ...self,
            hooks: self.hooks.set(shop.beforeDelivery, {
                id: `upgrade:${id}`,
                priority: 0,
                invoke(match, { player }, value) {
                    const { definition, form } = value;
                    if (form !== definition.normal || !definition.golden) {
                        return { state: match, value };
                    }
                    return {
                        state: removePlayerEffect(match, player, id),
                        value: golden(definition),
                    };
                },
            }),
        };
    },
    onDisable(self, { id }) {
        return { ...self, hooks: self.hooks.remove(shop.beforeDelivery, `upgrade:${id}`) };
    },
});

function nextRound(match) {
    const locked = lockFormation(match, match.round, "TIMEOUT");
    return settleBatch(locked, victory(locked));
}

function grant(match, definition) {
    return installPlayerEffect(match, match.players[0].ref, {
        definition,
        target: { type: "PLAYER" },
        source: null,
        lifetime: "MATCH",
        amount: 1,
    });
}

test("a frozen duplicate keeps its position through expansion and refill but tracks the live price", () => {
    const unit = operator("A");
    const levels = [
        { operatorSlots: 2, equipmentSlots: 0, upgradePrice: 5 },
        { operatorSlots: 3, equipmentSlots: 0, upgradePrice: 8 },
        { operatorSlots: 3, equipmentSlots: 0, upgradePrice: null },
    ];
    const upgrades = [];
    const start = makeMatch({
        funds: 10,
        definition: {
            rounds: [{}, { income: 2 }],
            operatorPool: copies([unit], 3),
            shop: { levels, prices: new Map([[unit, 3]]), upgradeDiscount: 2 },
        },
        shop: { operators: [slot(unit), slot(unit)] },
        strategy: {
            id: "loyalty",
            initialCommand: null,
            initialize(self) {
                self = shop.setPurchasePriceContribution(self, {
                    id: "loyalty",
                    group: null,
                    value: {
                        applies: (match, { player }) => player.get(match).economy.totalSpent >= 3,
                        override: null,
                        discount: 1,
                    },
                });
                return {
                    ...self,
                    hooks: self.hooks.set(
                        shop.upgraded,
                        notify("record", (match, { previousLevel, level, price }) => {
                            upgrades.push([previousLevel, level, price]);
                            return match;
                        }),
                    ),
                };
            },
        },
    });
    const player = start.players[0].ref;
    const frozen = shop.setFrozen(start, player, [right], true);
    const saved = shop.getSlot(player.get(frozen).shop.page, right);
    assert.equal(saved.frozen, true);
    assert.equal(shop.resolvePurchasePrice(frozen, player, saved.product), 3);
    const first = buy(frozen, 0);
    assert.deepEqual(player.get(first).shop.page.operators, [null, saved]);
    assert.equal(shop.resolvePurchasePrice(first, player, saved.product), 2);
    const expanded = shop.upgrade(first, player);
    assert.deepEqual(player.get(expanded).shop.page.operators, [null, saved, null]);
    assert.equal(player.get(expanded).shop.upgradePrice, 8);

    const next = nextRound(expanded);
    const { page, upgradePrice } = player.get(next).shop;
    assert.equal(upgradePrice, 6);
    assert.equal(page.operators[1].product, saved.product);
    assert.deepEqual(page.operators, [slot(unit), slot(unit), slot(unit)]);
    assert.equal(pool.remaining(next.operatorPool, unit), 2);
    const bought = buy(next, 1);
    assert.equal(player.get(bought).economy.funds, 0);
    assert.equal(player.get(bought).shop.page.operators[1], null);
    assert.equal(shop.canUpgrade(bought, player), false);
    const free = shop.discountUpgrade(bought, player, 7);
    assert.equal(player.get(free).shop.upgradePrice, 0);
    const max = shop.upgrade(free, player);
    assert.equal(player.get(max).shop.upgradePrice, null);
    assert.equal(shop.canUpgrade(max, player), false);
    assert.deepEqual(upgrades, [
        [1, 2, 5],
        [2, 3, 0],
    ]);
});

test("manual, command and round refresh each own their costs and retention rules", () => {
    const old = operator("old");
    const fresh = operator("fresh");
    const events = [];
    const start = makeMatch({
        funds: 5,
        shop: { operators: [slot(old, true)], freeRefreshes: 1 },
        definition: {
            operatorPool: copies([old, fresh]),
            shop: {
                refreshPrice: 2,
                prices: new Map([
                    [old, 1],
                    [fresh, 1],
                ]),
            },
        },
        strategy: {
            id: "reroll",
            initialCommand: {
                id: "replace",
                target: "NONE",
                cost: 3,
                usage: { type: "ROUND", count: 1 },
                duringRecruitment: false,
                execute: (match, { player }) => shop.refresh(match, player),
            },
            initialize(self) {
                self = shop.setOperatorRestriction(self, {
                    id: "reroll",
                    group: null,
                    value: { allows: (_, { definition }) => definition === fresh },
                });
                return {
                    ...self,
                    hooks: self.hooks
                        .set(
                            shop.refreshed,
                            notify("publish", (match, { player, page }) => {
                                if (player.index === 0) {
                                    assert.equal(player.get(match).shop.page, page);
                                    events.push(page.operators[0].product.form.id);
                                }
                                return match;
                            }),
                        )
                        .set(
                            shop.manuallyRefreshed,
                            notify("receipt", (match, { manualNumber, price }) => {
                                events.push([manualNumber, price]);
                                return match;
                            }),
                        ),
                };
            },
        },
    });
    const player = start.players[0].ref;
    events.length = 0;
    assert.equal(shop.resolveManualRefreshPrice(start, player), 0);
    const free = shop.manualRefresh(start, player);
    assert.equal(player.get(free).shop.freeRefreshes, 0);
    assert.equal(shop.resolveManualRefreshPrice(free, player), 2);
    const paid = shop.manualRefresh(free, player);
    assert.equal(player.get(paid).economy.funds, 3);

    const command = quoteCommand(start, player, { type: "NONE" });
    assert.ok(command);
    const used = player.get(useCommand(start, player, command));
    assert.equal(used.economy.funds, 2);
    assert.equal(used.shop.freeRefreshes, 1);
    assert.equal(used.roundStats.manualRefreshes, 0);
    assert.deepEqual(used.shop.page.operators, [slot(fresh)]);
    assert.deepEqual(events, ["fresh", [1, 0], "fresh", [2, 2], "fresh"]);

    const round = player.get(nextRound(start));
    assert.deepEqual(round.shop.page.operators, [slot(old)]);
    assert.equal(round.shop.freeRefreshes, 1);
    assert.equal(round.roundStats.manualRefreshes, 0);
    assert.equal(round.economy.totalSpent, 0);
});

test("a special filter expires on stocking even when the natural draw satisfies it", () => {
    const eligible = operator("eligible");
    const excluded = operator("excluded");
    const item = equipment("gear");
    const start = makeMatch({
        shop: { operators: [null, null, null], equipment: [null], freeRefreshes: 1 },
        definition: {
            operatorPool: copies([eligible, excluded], 2),
            equipmentPool: copies([item], 1),
            shop: {
                prices: new Map([
                    [eligible, 1],
                    [excluded, 1],
                    [item, 1],
                ]),
            },
        },
    });
    const player = start.players[0].ref;
    const ready = grant(
        start,
        effect("restricted", {
            onEnable(self, { id }) {
                const source = `restricted:${id}`;
                self = shop.setFreeRefreshRestriction(self, {
                    id: source,
                    group: null,
                    value: { allows: () => false },
                });
                self = shop.setOperatorRestriction(self, {
                    id: source,
                    group: null,
                    value: { allows: (_, { definition }) => definition === eligible },
                });
                return {
                    ...self,
                    hooks: self.hooks.set(shop.beforeStock, {
                        id: source,
                        priority: 0,
                        invoke(match, { player }, page) {
                            return { state: removePlayerEffect(match, player, id), value: page };
                        },
                    }),
                };
            },
            onDisable(self, { id }) {
                const source = `restricted:${id}`;
                self = shop.removeFreeRefreshRestriction(self, source);
                self = shop.removeOperatorRestriction(self, source);
                return { ...self, hooks: self.hooks.remove(shop.beforeStock, source) };
            },
        }),
    );
    const price = shop.resolveManualRefreshPrice(ready, player);
    assert.equal(shop.canManualRefresh(ready, player), true);
    assert.ok(price > 0);
    const refreshed = shop.manualRefresh(ready, player);
    const self = player.get(refreshed);
    assert.equal(self.roundStats.spent, price);
    assert.equal(self.shop.freeRefreshes, 1);
    assert.equal(self.effects.length, 0);
    assert.deepEqual(self.shop.page.operators.filter(Boolean), [slot(eligible), slot(eligible)]);
    assert.equal(self.shop.page.operators.length, 3);
    assert.deepEqual(self.shop.page.equipment, [slot(item)]);
    assert.equal(pool.remaining(refreshed.operatorPool, eligible), 2);
    assert.equal(pool.remaining(refreshed.equipmentPool, item), 1);
    const ordinary = player.get(shop.manualRefresh(refreshed, player));
    assert.equal(ordinary.shop.freeRefreshes, 0);
    assert.ok(ordinary.shop.page.operators.some((s) => s?.product.definition === excluded));
});

test("replenishment preserves changes to frozen slots made while stocking", () => {
    const unit = operator("unit");
    const other = operator("other");
    const start = makeMatch({
        shop: { operators: [slot(unit, true), slot(unit, true), slot(other)] },
        strategy: {
            id: "exchange",
            initialCommand: null,
            initialize(self) {
                const hooks = self.hooks.set(shop.beforeStock, {
                    id: "exchange",
                    priority: 0,
                    accepts: (_, __, page) => page.operators[0]?.frozen === true,
                    invoke(match, { player }, page) {
                        const taken = shop.take(match, player, [left]);
                        return {
                            state: shop.setOperatorSlot(taken, player, 1, slot(other, true)),
                            value: page,
                        };
                    },
                });
                return { ...self, hooks };
            },
        },
    });
    const [self] = nextRound(start).players;
    assert.equal(self.inventory.chess.size, 1);
    assert.equal(shop.getSlot(self.shop.page, left), null);
    assert.deepEqual(shop.getSlot(self.shop.page, right), slot(other, true));
});

test("both direct edits and stocking reject invalid products before they reach the shelf", () => {
    const unit = operator("unit");
    const other = operator("other");
    const gear = equipment("gear");
    const start = makeMatch({ shop: { operators: [slot(unit)], equipment: [slot(gear)] } });
    const player = start.players[0].ref;
    const mismatch = { product: { definition: unit, form: other.normal }, frozen: false };
    assert.throws(() => shop.setOperatorSlot(start, player, 0, mismatch), /form/);
    const unpriced = equipment("reward");
    assert.throws(() => shop.setEquipmentSlot(start, player, 0, slot(unpriced)), /price/);
    const invalid = grant(
        start,
        effect("replace", {
            onEnable(self) {
                const hooks = self.hooks.set(shop.beforeStock, {
                    id: "replace",
                    priority: 0,
                    invoke: (state, _, page) => ({
                        state,
                        value: { ...page, equipment: [slot(unpriced)] },
                    }),
                });
                return { ...self, hooks };
            },
        }),
    );
    assert.throws(() => shop.refresh(invalid, player), /price/);
});

test("beforeStock sees retained positions and refreshed keeps the published page after a listener edits stock", () => {
    const target = operator("target", { tier: 2 });
    const basic = operator("basic");
    const observed = [];
    const start = makeMatch({
        shop: { operators: [slot(target, true), null] },
        definition: {
            operatorPool: copies([target, basic]),
            shop: {
                prices: new Map([
                    [target, 2],
                    [basic, 1],
                ]),
            },
        },
    });
    const guarantee = effect("rightmost", {
        onEnable(self, { id }) {
            const source = `rightmost:${id}`;
            const hooks = self.hooks
                .set(shop.beforeStock, {
                    id: source,
                    priority: 0,
                    invoke(state, _, page) {
                        assert.deepEqual(page.operators, [slot(target, true), slot(basic)]);
                        return {
                            state,
                            value: { ...page, operators: [slot(basic), slot(target)] },
                        };
                    },
                })
                .set(
                    shop.refreshed,
                    notify(`${source}:clear`, (match, { player }) =>
                        shop.setOperatorSlot(match, player, 1, null),
                    ),
                )
                .set(
                    shop.refreshed,
                    notify(`${source}:observe`, (match, { player, page }) => {
                        observed.push(page.operators);
                        assert.equal(shop.getSlot(player.get(match).shop.page, right), null);
                        return match;
                    }),
                );
            return { ...self, hooks };
        },
        onDisable(self, { id }) {
            const source = `rightmost:${id}`;
            const hooks = self.hooks
                .remove(shop.beforeStock, source)
                .remove(shop.refreshed, `${source}:clear`)
                .remove(shop.refreshed, `${source}:observe`);
            return { ...self, hooks };
        },
    });
    nextRound(grant(start, guarantee));
    assert.deepEqual(observed, [[slot(target), slot(target)]]);
});

test("a queued refresh applies once and the next hook continues from its page and updated shop", () => {
    const ordinary = operator("ordinary");
    const special = operator("special", { tier: 2 });
    const start = makeMatch({
        definition: {
            operatorPool: copies([ordinary, special]),
            shop: {
                prices: new Map([
                    [ordinary, 1],
                    [special, 2],
                ]),
                levels: [
                    { operatorSlots: 1, equipmentSlots: 0, upgradePrice: 0 },
                    { operatorSlots: 2, equipmentSlots: 0, upgradePrice: null },
                ],
            },
        },
        strategy: {
            id: "expand",
            initialCommand: null,
            initialize(self) {
                return {
                    ...self,
                    hooks: self.hooks.set(shop.beforeStock, {
                        id: "upgrade",
                        priority: 0,
                        accepts: (_, __, page) => page.operators[0]?.product.definition === special,
                        invoke(match, { player }, page) {
                            const expanded = shop.upgrade(match, player);
                            return {
                                state: shop.setOperatorSlot(expanded, player, 1, slot(ordinary)),
                                value: page,
                            };
                        },
                    }),
                };
            },
        },
    });
    const player = start.players[0].ref;
    const guarantee = effect("guarantee", {
        onEnable(self, { id, amount }) {
            const source = `guarantee:${id}`;
            const hooks = self.hooks
                .set(shop.beforeStock, {
                    id: source,
                    priority: 10,
                    invoke(match, { player }, page) {
                        let state = removePlayerEffect(match, player, id);
                        if (amount > 1) {
                            state = installPlayerEffect(state, player, {
                                definition: guarantee,
                                source: null,
                                lifetime: "MATCH",
                                target: { type: "PLAYER" },
                                amount: amount - 1,
                            });
                        }
                        return {
                            state,
                            value: {
                                ...page,
                                operators: [slot(special), ...page.operators.slice(1)],
                            },
                        };
                    },
                })
                .set(shop.beforeStock, {
                    id: `${source}:removed`,
                    priority: 0,
                    invoke: () => assert.fail("a consumed effect cannot edit the page again"),
                });
            return { ...self, hooks };
        },
        onDisable(self, { id }) {
            const source = `guarantee:${id}`;
            const hooks = self.hooks
                .remove(shop.beforeStock, source)
                .remove(shop.beforeStock, `${source}:removed`);
            return { ...self, hooks };
        },
    });
    const ready = installPlayerEffect(start, player, {
        definition: guarantee,
        source: null,
        lifetime: "MATCH",
        target: { type: "PLAYER" },
        amount: 2,
    });
    const first = shop.refresh(ready, player);
    assert.deepEqual(player.get(first).shop.page.operators, [slot(special), slot(ordinary)]);
    assert.deepEqual(
        player.get(first).effects.map((effect) => effect.amount),
        [1],
    );
    const second = shop.refresh(first, player);
    assert.equal(player.get(second).effects.length, 0);
});

test("a purchase rereads the slot and reports the sale after delivery and gain", () => {
    const cheap = operator("cheap");
    const costly = operator("costly");
    const events = [];
    const start = makeMatch({
        funds: 2,
        shop: { operators: [slot(cheap)] },
        definition: {
            operatorPool: copies([cheap, costly]),
            shop: {
                prices: new Map([
                    [cheap, 3],
                    [costly, 5],
                ]),
            },
        },
        strategy: {
            id: "receipt",
            initialCommand: null,
            initialize(self) {
                self = shop.setPurchasePriceContribution(self, {
                    id: "sale",
                    group: null,
                    value: discount,
                });
                return {
                    ...self,
                    hooks: self.hooks
                        .set(shop.beforeDelivery, {
                            id: "delivery",
                            priority: 0,
                            invoke(match, { player, position, product, price }, value) {
                                const self = player.get(match);
                                assert.equal(self.economy.funds, 0);
                                assert.equal(self.shop.page.operators[0], null);
                                assert.deepEqual(position, left);
                                assert.deepEqual(product, normal(cheap));
                                assert.equal(price, 2);
                                events.push("delivery");
                                return { state: match, value };
                            },
                        })
                        .set(
                            operatorGained,
                            notify("gain", (match, { chess }) => {
                                events.push(chess.form);
                                return match;
                            }),
                        )
                        .set(
                            shop.purchased,
                            notify("sale", (match, { position, product, delivery, price }) => {
                                assert.deepEqual(position, left);
                                assert.equal(product, delivery);
                                events.push(price);
                                return match;
                            }),
                        ),
                };
            },
        },
    });
    const player = start.players[0].ref;
    const product = shop.getSlot(player.get(start).shop.page, left).product;
    assert.equal(shop.resolvePurchasePrice(start, player, product), 2);
    assert.equal(shop.canPurchase(start, player, left), true);
    const changed = shop.setOperatorSlot(start, player, 0, slot(costly));
    assert.equal(shop.resolvePurchasePrice(changed, player, normal(costly)), 4);
    assert.equal(shop.canPurchase(changed, player, left), false);
    assert.equal(shop.purchase(changed, player, left), changed);
    const bought = shop.purchase(start, player, left);
    assert.deepEqual(events, ["delivery", cheap.normal, 2]);
    assert.equal(shop.canPurchase(bought, player, left), false);
    assert.equal(shop.purchase(bought, player, left), bought);
});

test("the source of a discount removes it on the next matching purchase", () => {
    const unit = operator("A");
    const item = equipment("item");
    const start = makeMatch({
        shop: { operators: [slot(unit)], equipment: [slot(item)] },
        definition: {
            shop: {
                prices: new Map([
                    [unit, 3],
                    [item, 4],
                ]),
            },
        },
    });
    const player = start.players[0].ref;
    const ready = grant(start, nextEquipmentDiscount);
    const afterOperator = buy(ready, 0);
    assert.equal(shop.resolvePurchasePrice(afterOperator, player, normal(item)), 3);
    const afterEquipment = shop.purchase(afterOperator, player, gear);
    assert.equal(player.get(afterEquipment).roundStats.spent, 6);
    assert.equal(shop.resolvePurchasePrice(afterEquipment, player, normal(item)), 4);
});

test("a first-purchase modifier sees the updated purchase count during nested delivery", () => {
    const unit = operator("A");
    const start = makeMatch({
        funds: 6,
        shop: { operators: [slot(unit), slot(unit)] },
        definition: { shop: { prices: new Map([[unit, 3]]) } },
        strategy: {
            id: "buy-both",
            initialCommand: null,
            initialize(self) {
                self = shop.setPurchasePriceContribution(self, {
                    id: "first-purchase",
                    group: null,
                    value: {
                        ...discount,
                        applies: (match, { player }) =>
                            player.get(match).roundStats.purchases === 0,
                    },
                });
                const hooks = self.hooks.set(shop.beforeDelivery, {
                    id: "buy-second",
                    priority: 1,
                    accepts: (_, { position }) => position.index === 0,
                    invoke: (match, { player }, value) => ({
                        state: shop.purchase(match, player, right),
                        value,
                    }),
                });
                return { ...self, hooks };
            },
        },
    });
    const [buyer] = buy(start, 0).players;
    assert.equal(buyer.economy.funds, 1);
});

test("only discounts applicable to the product compete within their group", () => {
    const a = operator("A");
    const b = operator("B");
    const both = makeMatch({
        shop: { operators: [slot(a), slot(b)] },
        definition: {
            shop: {
                prices: new Map([
                    [a, 3],
                    [b, 3],
                ]),
            },
        },
        strategy: {
            id: "sale",
            initialCommand: null,
            initialize(self) {
                self = shop.setPurchasePriceContribution(self, {
                    id: "general",
                    value: discount,
                    group: { id: "sale", priority: 1 },
                });
                return shop.setPurchasePriceContribution(self, {
                    id: "exclusive",
                    group: { id: "sale", priority: 2 },
                    value: {
                        ...discount,
                        applies: (_, { product }) => product.definition === a,
                        discount: 2,
                    },
                });
            },
        },
    });
    const player = both.players[0].ref;
    assert.equal(shop.resolvePurchasePrice(both, player, normal(a)), 1);
    assert.equal(shop.resolvePurchasePrice(both, player, normal(b)), 2);

    assert.equal(shop.resolvePurchasePrice(buy(both, 0), player, normal(a)), 1);
});

test("the first resolved override is discounted even when the discount sorts earlier", () => {
    const unit = operator("A");
    const fixed = { applies: () => true, override: 2, discount: 0 };
    const start = makeMatch({
        shop: { operators: [slot(unit), slot(unit)] },
        definition: { shop: { prices: new Map([[unit, 8]]) } },
        strategy: {
            id: "sale",
            initialCommand: null,
            initialize(self) {
                self = shop.setPurchasePriceContribution(self, {
                    id: "later",
                    group: null,
                    value: { ...fixed, override: 5 },
                });
                self = shop.setPurchasePriceContribution(self, {
                    id: "fixed",
                    group: null,
                    value: fixed,
                });
                return shop.setPurchasePriceContribution(self, {
                    id: "discount",
                    group: null,
                    value: discount,
                });
            },
        },
    });
    const player = start.players[0].ref;
    assert.equal(shop.resolvePurchasePrice(start, player, normal(unit)), 1);
});

test("beforeDelivery cannot substitute a different product definition after payment", () => {
    const unit = operator("A");
    const other = operator("B");
    const start = makeMatch({
        shop: { operators: [slot(unit), slot(other)] },
        strategy: {
            id: "substitute",
            initialCommand: null,
            initialize(self) {
                const hooks = self.hooks.set(shop.beforeDelivery, {
                    id: "substitute",
                    priority: 0,
                    invoke: (state) => ({ state, value: normal(other) }),
                });
                return { ...self, hooks };
            },
        },
    });
    assert.throws(() => buy(start, 0), /purchased definition/);
});

test("automatic promotion and upgraded delivery produce the same elite with distinct receipts", () => {
    const unit = operator("A", { golden: { id: "elite", requiredCopies: 3 } });
    const receipts = [];
    const start = makeMatch({
        shop: { operators: [slot(unit)] },
        strategy: {
            id: "delivery",
            initialCommand: null,
            initialize(self) {
                return {
                    ...self,
                    hooks: self.hooks.set(
                        shop.purchased,
                        notify("receipt", (match, { product, delivery }) => {
                            receipts.push([product, delivery]);
                            return match;
                        }),
                    ),
                };
            },
        },
    });
    const player = start.players[0].ref;
    const one = acquireChess(start, player, normal(unit));
    const two = acquireChess(one, player, normal(unit));
    const promoted = player.get(buy(two, 0));
    const upgraded = player.get(buy(grant(start, upgradeDelivery), 0));
    for (const self of [promoted, upgraded]) {
        assert.equal(self.inventory.chess.size, 1);
        assert.equal([...self.inventory.chess.values()][0].form, unit.golden);
    }
    assert.equal(promoted.roundStats.promotions, 1);
    assert.equal(upgraded.roundStats.promotions, 0);
    assert.equal(upgraded.effects.length, 0);
    assert.deepEqual(receipts, [
        [normal(unit), normal(unit)],
        [normal(unit), golden(unit)],
    ]);
});

test("neither row can sell into a full inventory even when the pair would merge", () => {
    const unit = operator("A", { golden: { id: "elite", requiredCopies: 2 } });
    const item = equipment("gear", { golden: { id: "advanced" } });
    const start = makeMatch({
        definition: { benchSize: 1, equipmentSlots: 1 },
        shop: { operators: [slot(unit), slot(unit)], equipment: [slot(item), slot(item)] },
    });
    const player = start.players[0].ref;
    const full = shop.purchase(buy(start, 0), player, gear);
    assert.equal(player.get(full).roundStats.purchases, 2);
    for (const position of [right, { row: "equipment", index: 1 }]) {
        assert.equal(shop.canPurchase(full, player, position), false);
        assert.equal(shop.purchase(full, player, position), full);
    }
});

test("free sale, taking and removal have distinct purchase, gain and stock consequences", () => {
    const unit = operator("A");
    const events = [];
    const start = makeMatch({
        funds: 0,
        shop: { operators: [slot(unit, true)] },
        definition: { operatorPool: copies([unit], 1) },
        strategy: {
            id: "audit",
            initialCommand: null,
            initialize(self) {
                return {
                    ...self,
                    hooks: self.hooks
                        .set(
                            operatorGained,
                            notify("gain", (match) => {
                                events.push("gain");
                                return match;
                            }),
                        )
                        .set(
                            shop.purchased,
                            notify("sale", (match, { price }) => {
                                events.push(price);
                                return match;
                            }),
                        ),
                };
            },
        },
    });
    const player = start.players[0].ref;
    const removed = shop.setOperatorSlot(start, player, 0, null);
    assert.equal(pool.remaining(removed.operatorPool, unit), 1);
    assert.deepEqual(events, []);
    const taken = shop.take(start, player, [left]);
    assert.equal(pool.remaining(taken.operatorPool, unit), 0);
    assert.deepEqual(events, ["gain"]);
    const bought = buy(start, 0);
    assert.equal(pool.remaining(bought.operatorPool, unit), 0);
    assert.deepEqual(events, ["gain", "gain", 0]);
    assert.deepEqual(
        [removed, taken, bought].map((match) => player.get(match).roundStats.purchases),
        [0, 0, 1],
    );
    for (const match of [removed, taken, bought]) {
        assert.equal(player.get(match).shop.page.operators[0], null);
        assert.equal(player.get(match).roundStats.spent, 0);
    }
});

test("taking a batch clears both rows before a nested gain can replace later deliveries", () => {
    const first = operator("first");
    const bonus = operator("bonus");
    const original = equipment("original");
    const replacement = equipment("replacement");
    const gains = [];
    const start = makeMatch({
        funds: 0,
        shop: { operators: [slot(first)], equipment: [slot(original, true)] },
        definition: {
            operatorPool: copies([first, bonus]),
            equipmentPool: copies([original, replacement], 1),
            shop: {
                prices: new Map([
                    [first, 3],
                    [original, 2],
                    [replacement, 1],
                ]),
            },
        },
        strategy: {
            id: "nested",
            initialCommand: null,
            initialize(self) {
                return {
                    ...self,
                    hooks: self.hooks.set(
                        operatorGained,
                        notify("bonus", (match, { player, chess }) => {
                            gains.push(chess.form);
                            if (chess.form !== first.normal) return match;
                            assert.deepEqual(player.get(match).shop.page, {
                                operators: [null],
                                equipment: [null],
                            });
                            const stocked = shop.setEquipmentSlot(
                                match,
                                player,
                                0,
                                slot(replacement),
                            );
                            return acquireChess(stocked, player, normal(bonus));
                        }),
                    ),
                };
            },
        },
    });
    const player = start.players[0].ref;
    const taken = shop.take(grant(start, nextEquipmentDiscount), player, [left, gear]);
    const self = player.get(taken);
    assert.deepEqual(gains, [first.normal, bonus.normal]);
    assert.equal(shop.resolvePurchasePrice(taken, player, normal(replacement)), 0);
    assert.equal(self.inventory.equipment[0].form, original.normal);
    assert.deepEqual(shop.getSlot(self.shop.page, gear), slot(replacement));
    assert.equal(pool.remaining(taken.equipmentPool, original), 0);
    assert.equal(pool.remaining(taken.equipmentPool, replacement), 1);
});

test("level sizes apply to both rows and upgrading only adds empty slots", () => {
    const unit = operator("unit");
    const start = makeMatch({
        definition: {
            operatorPool: copies([unit], 1),
            shop: {
                levels: [
                    { operatorSlots: 2, equipmentSlots: 1, upgradePrice: 0 },
                    { operatorSlots: 2, equipmentSlots: 2, upgradePrice: null },
                ],
                prices: new Map([[unit, 1]]),
            },
        },
    });
    const player = start.players[0].ref;
    assert.deepEqual(player.get(start).shop.page, {
        operators: [slot(unit), null],
        equipment: [null],
    });
    const frozen = shop.setFrozen(start, player, [left, right, gear], true);
    const upgraded = shop.upgrade(frozen, player);
    assert.deepEqual(player.get(upgraded).shop.page, {
        operators: [slot(unit, true), null],
        equipment: [null, null],
    });
});

test("a delivery upgrade waits for a normal product with a golden form", () => {
    const plain = operator("plain");
    const unit = operator("A", { golden: { id: "elite", requiredCopies: 3 } });
    const start = makeMatch({ shop: { operators: [slot(plain), slot(unit), slot(unit)] } });
    const player = start.players[0].ref;
    const ready = grant(grant(start, upgradeDelivery), upgradeDelivery);
    const skipped = buy(ready, 0);
    assert.equal(player.get(skipped).effects.length, 2);
    const first = buy(skipped, 1);
    assert.equal(player.get(first).effects.length, 1);
    const last = buy(first, 2);
    assert.deepEqual(
        [...player.get(last).inventory.chess.values()].map(({ form }) => form),
        [plain.normal, unit.golden, unit.golden],
    );
});

test("upgraded equipment delivery leaves the ordinary pool copy available", () => {
    const item = equipment("gear", { golden: { id: "advanced" } });
    const start = makeMatch({
        shop: { equipment: [slot(item)] },
        definition: { equipmentPool: copies([item], 1) },
    });
    const player = start.players[0].ref;
    const ready = grant(start, upgradeDelivery);
    const bought = shop.purchase(ready, player, gear);
    assert.equal(player.get(bought).inventory.equipment[0].form, item.golden);
    assert.equal(pool.remaining(bought.equipmentPool, item), 1);
    const ordinary = shop.purchase(start, player, gear);
    assert.equal(player.get(ordinary).inventory.equipment[0].form, item.normal);
    assert.equal(pool.remaining(ordinary.equipmentPool, item), 0);
});
