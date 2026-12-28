import assert from "node:assert/strict";
import { test } from "node:test";
import {
    confirmChoice,
    currentDecision,
    lockFormation,
    move,
    purchase,
    quotePurchase,
    settleBatch,
} from "arkbattle-stronghold";
import { acquireChess, acquireEquipment, grantLayers } from "arkbattle-stronghold/core";
import { buy, makeMatch, equipment, operator, offer, pool, victory } from "./helpers.js";
import {
    investor as investorDefinition,
    czerny,
    leithanienDrum,
    ingeniousDesign,
} from "arkbattle-stronghold/content";

const normal = operator("normal", { tier: 3 });
const badge = equipment("badge", { upgrade: equipment("upgraded-badge") });

test("a purchase rechecks the quoted offer and only delivers that copy", () => {
    const match = makeMatch({
        funds: 10,
        shop: {
            operators: [offer(normal, 3), offer(normal, 3)],
            equipment: [offer(leithanienDrum)],
        },
    });
    const { operators, equipment } = match.players[0].shop;
    const quote = JSON.parse(
        JSON.stringify(quotePurchase(match, match.players[0].ref, operators[1].id)),
    );
    assert.equal(purchase(match, match.players[0].ref, { ...quote, price: 2 }), match);
    const bought = purchase(match, match.players[0].ref, quote);
    const player = bought.players[0];
    const [chess] = player.inventory.chess.values();
    assert.deepEqual(player.formation.bench.at(-1), { type: "OPERATOR", chess: chess.id });
    assert.equal(player.shop.operators[0], match.players[0].shop.operators[0]);
    assert.equal(player.shop.operators[1], null);
    assert.equal(purchase(bought, bought.players[0].ref, quote), bought);

    const free = buy(bought, equipment[0].id);
    const {
        inventory,
        economy: { funds },
        roundStats,
    } = free.players[0];
    assert.equal(inventory.equipment[0].definition, leithanienDrum);
    assert.equal(funds, 7);
    assert.equal(roundStats.spent, 3);
    assert.equal(roundStats.purchases, 2);
    assert.equal(roundStats.acquired, 1);
    assert.equal(roundStats.chessGained, 2);
    assert.equal(free.players[1], match.players[1]);
});

function investor(id) {
    return operator(id, { tier: 3, covenants: ["INVESTOR"] });
}

function beforeCzerny(strategy) {
    const investors = [investor("A"), investor("B"), investor("C")];
    const items = [leithanienDrum, equipment("sword"), equipment("shield"), badge];
    const shop = {
        levels: [1, 2, 3, 4].map((level) => ({
            operatorSlots: level === 1 ? 1 : 5,
            equipmentSlots: 1,
            upgradePrice: level === 4 ? null : 5,
        })),
        equipmentPrices: new Map(items.map((item) => [item, 2])),
    };
    let match = makeMatch({
        funds: 10,
        strategy,
        shop: {
            level: 4,
            operators: [
                offer(czerny, 3),
                ...investors.map((unit) => offer(unit)),
                offer(normal, 3),
            ],
            equipment: [offer(badge, 2)],
        },
        definition: { shop, equipmentPool: pool(items), covenants: [investorDefinition] },
    });
    for (const item of match.players[0].shop.operators.slice(1, 4)) {
        match = buy(match, item.id);
    }
    const entry = match.players[0].formation.bench[9];
    return move(match, match.players[0].ref, {
        from: { bench: 9, entry },
        to: { tile: [1, 1], direction: "RIGHT" },
    });
}

test("temporary Investor layers count toward the third trigger", () => {
    function drums(temporary) {
        const match = beforeCzerny();
        const base = grantLayers(match, match.players[0].ref, ["INVESTOR"], 99, {
            kind: "permanent",
            allowInactive: true,
            budget: null,
        });
        const ready = grantLayers(base, base.players[0].ref, ["INVESTOR"], temporary, {
            kind: "temporary",
            allowInactive: true,
            budget: null,
        });
        const after = buy(ready, ready.players[0].shop.operators[0].id);
        return after.players[0].inventory.equipment.filter(Boolean).map((item) => item.definition);
    }

    assert.deepEqual(drums(0), [leithanienDrum.upgrade]);
    assert.deepEqual(drums(1), [leithanienDrum.upgrade, leithanienDrum]);
});

test("Tin Man samples Investor before entry and after removing all promotion materials", () => {
    const layers = { kind: "permanent", allowInactive: true, budget: null };
    function trait(amount) {
        return {
            id: "invest-" + amount,
            hooks: {
                gain: [
                    {
                        invoke: (match, { player }) =>
                            grantLayers(match, player, ["INVESTOR"], amount, layers),
                    },
                ],
            },
        };
    }
    const tin = operator("tin", {
        covenants: ["INVESTOR"],
        garrisons: [trait(4)],
        golden: { id: "golden-tin", requiredCopies: 3, garrisons: [trait(8)] },
    });
    const allies = [investor("A"), investor("B"), investor("C")];
    const start = makeMatch({
        definition: { operatorPool: pool([...allies, tin]), covenants: [investorDefinition] },
        shop: { operators: [offer(tin)] },
    });
    const initial = grantLayers(start, start.players[0].ref, ["INVESTOR"], 100, layers);
    const pair = allies
        .slice(0, 2)
        .reduce(
            (state, unit) => acquireChess(state, state.players[0].ref, unit, "NORMAL"),
            initial,
        );
    const first = acquireChess(pair, pair.players[0].ref, tin, "NORMAL");
    const second = acquireChess(first, first.players[0].ref, tin, "NORMAL");
    const total = (state) => state.players[0].covenants.get("INVESTOR").permanent;
    assert.equal(total(first) - total(pair), 4);
    assert.equal(total(second) - total(first), 12);

    const offerId = second.players[0].shop.operators[0].id;
    const merged = buy(second, offerId);
    assert.equal(total(merged) - total(second), 8);

    const active = acquireChess(second, second.players[0].ref, allies[2], "NORMAL");
    assert.equal(total(buy(active, offerId)) - total(active), 24);
});

test("Czerny triggers twice, then the free pick can merge without reopening the reward", () => {
    function prepare() {
        const start = beforeCzerny(ingeniousDesign);
        return buy(start, start.players[0].shop.equipment[0].id);
    }

    const match = prepare();
    const before = match.players[0];
    const quote = quotePurchase(match, match.players[0].ref, before.shop.operators[0].id);
    const recruited = purchase(match, match.players[0].ref, quote);
    const player = recruited.players[0];
    assert.equal(player.economy.funds, before.economy.funds - 3);
    assert.equal(player.roundStats.purchases, before.roundStats.purchases + 1);
    assert.equal(player.roundStats.acquired, before.roundStats.acquired + 1);
    assert.equal(player.inventory.equipment[1].definition, leithanienDrum.upgrade);

    const [choice] = player.choices;
    assert.deepEqual(choice.options.find((item) => item.id === badge.id).result, {
        type: "REWARD",
        reward: { type: "EQUIPMENT", definition: badge, source: "POOL" },
    });
    const repeated = prepare();
    const replay = purchase(repeated, repeated.players[0].ref, quote);
    assert.notEqual(player.rngState, before.rngState);
    assert.equal(recruited.players[1], match.players[1]);
    assert.ok(choice.options.every((option) => option.price === 0));
    assert.deepEqual(
        replay.players[0].choices[0].options.map((option) => option.id),
        choice.options.map((option) => option.id),
    );
    assert.equal(
        quotePurchase(recruited, recruited.players[0].ref, player.shop.operators.at(-1).id),
        null,
    );
    assert.equal(
        confirmChoice(recruited, recruited.players[0].ref, choice.id + 1, badge.id),
        recruited,
    );

    const concurrent = buy(recruited, recruited.players[1].shop.operators[0].id, 1);
    assert.equal(concurrent.players[1].economy.funds, recruited.players[1].economy.funds - 3);
    const resolved = confirmChoice(concurrent, concurrent.players[0].ref, choice.id, badge.id);
    const after = resolved.players[0];
    assert.equal(after.inventory.equipment[0].definition, badge.upgrade);
    assert.equal(after.choices.length, 0);
    assert.equal(after.economy.funds, player.economy.funds);
    assert.equal(after.roundStats.purchases, player.roundStats.purchases);
    assert.equal(after.rngState, player.rngState);
    assert.equal(confirmChoice(resolved, resolved.players[0].ref, choice.id, badge.id), resolved);
});

test("a first equipment upgrade during settlement opens its reward at the next preparation", () => {
    const grant = {
        invoke: (state, { player }) => acquireEquipment(state, player, badge, "GRANT"),
    };
    const start = makeMatch({
        players: 1,
        strategy: ingeniousDesign,
        definition: {
            covenants: [{ id: "YAN", tiers: [{ count: 0 }], hooks: { battleSettled: [grant] } }],
            equipmentPool: pool(["sword", "shield", "staff"].map((id) => equipment(id))),
        },
    });
    const locked = lockFormation(
        acquireEquipment(start, start.players[0].ref, badge, "GRANT"),
        1,
        "TIMEOUT",
    );
    const next = settleBatch(locked, victory(locked));
    const choice = currentDecision(next, next.players[0].ref);
    assert.equal(choice.source, ingeniousDesign.id);
    const resolved = confirmChoice(next, next.players[0].ref, choice.id, "shield");
    assert.deepEqual(
        resolved.players[0].inventory.equipment.filter(Boolean).map((item) => item.definition.id),
        ["upgraded-badge", "shield"],
    );
});
