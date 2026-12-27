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
import { acquireEquipment, grantLayers } from "arkbattle-stronghold/core";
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
    const quote = JSON.parse(JSON.stringify(quotePurchase(match, 0, operators[1].id)));
    assert.equal(purchase(match, 0, { ...quote, price: 2 }), match);
    const bought = purchase(match, 0, quote);
    const player = bought.players[0];
    const [chess] = player.inventory.chess.values();
    assert.deepEqual(player.formation.bench.at(-1), { type: "OPERATOR", chess: chess.id });
    assert.equal(player.shop.operators[0], match.players[0].shop.operators[0]);
    assert.equal(player.shop.operators[1], null);
    assert.equal(purchase(bought, 0, quote), bought);

    const free = buy(bought, equipment[0].id);
    const { inventory, funds, roundStats } = free.players[0];
    assert.equal(inventory.equipment[0].definition, leithanienDrum);
    assert.equal(funds, 7);
    assert.equal(roundStats.spent, 3);
    assert.equal(roundStats.purchases, 2);
    assert.equal(roundStats.acquired, 1);
    assert.equal(roundStats.chessGained, 2);
    assert.equal(free.players[1], match.players[1]);
});

function investor(id, normalId = id) {
    return operator(id, {
        tier: 3,
        normalId,
        operatorId: normalId,
        isGolden: id !== normalId,
        covenants: ["INVESTOR"],
    });
}

function beforeCzerny(third, strategy) {
    const first = investor("A");
    const investors = [
        third.isGolden ? { ...first, promotion: { count: 3, target: third } } : first,
        investor("B"),
        third,
    ];
    const items = [leithanienDrum, equipment("sword"), equipment("shield"), badge];
    const shop = {
        levels: [1, 2, 3, 4].map((level) => ({
            operatorSlots: level === 1 ? 1 : 5,
            equipmentSlots: 1,
            upgradePrice: level === 4 ? null : 5,
        })),
        equipmentPrices: new Map(items.map(({ id }) => [id, 2])),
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
    return move(match, 0, { from: { bench: 9, entry }, to: { tile: [1, 1], direction: "RIGHT" } });
}

test("Investor counts distinct operators across board and bench before applying stacks", () => {
    function drums(third, temporary) {
        const match = beforeCzerny(third);
        const base = grantLayers(match, 0, ["INVESTOR"], 99, {
            kind: "permanent",
            allowInactive: true,
            budget: null,
        });
        const ready = grantLayers(base, 0, ["INVESTOR"], temporary, {
            kind: "temporary",
            allowInactive: true,
            budget: null,
        });
        const after = buy(ready, ready.players[0].shop.operators[0].id);
        return after.players[0].inventory.equipment.filter(Boolean).map((item) => item.definition);
    }

    assert.deepEqual(drums(investor("golden-A", "A"), 1), [leithanienDrum]);
    assert.deepEqual(drums(investor("C"), 0), [leithanienDrum.upgrade]);
    assert.deepEqual(drums(investor("C"), 1), [leithanienDrum.upgrade, leithanienDrum]);
});

test("Czerny triggers twice, then the free pick can merge without reopening the reward", () => {
    function prepare() {
        const start = beforeCzerny(investor("C"), ingeniousDesign);
        return buy(start, start.players[0].shop.equipment[0].id);
    }

    const match = prepare();
    const before = match.players[0];
    const quote = quotePurchase(match, 0, before.shop.operators[0].id);
    const recruited = purchase(match, 0, quote);
    const player = recruited.players[0];
    assert.equal(player.funds, before.funds - 3);
    assert.equal(player.roundStats.purchases, before.roundStats.purchases + 1);
    assert.equal(player.roundStats.acquired, before.roundStats.acquired + 1);
    assert.equal(player.inventory.equipment[1].definition, leithanienDrum.upgrade);

    const [choice] = player.choices;
    assert.deepEqual(choice.options.find((item) => item.id === badge.id).result, {
        type: "REWARD",
        reward: { type: "EQUIPMENT", definition: badge, source: "POOL" },
    });
    const replay = purchase(prepare(), 0, quote);
    assert.notEqual(player.rngState, before.rngState);
    assert.equal(recruited.players[1], match.players[1]);
    assert.ok(choice.options.every((option) => option.price === 0));
    assert.deepEqual(
        replay.players[0].choices[0].options.map((option) => option.id),
        choice.options.map((option) => option.id),
    );
    assert.equal(quotePurchase(recruited, 0, player.shop.operators.at(-1).id), null);
    assert.equal(confirmChoice(recruited, 0, choice.id + 1, badge.id), recruited);

    const concurrent = buy(recruited, recruited.players[1].shop.operators[0].id, 1);
    assert.equal(concurrent.players[1].funds, recruited.players[1].funds - 3);
    const resolved = confirmChoice(concurrent, 0, choice.id, badge.id);
    const after = resolved.players[0];
    assert.equal(after.inventory.equipment[0].definition, badge.upgrade);
    assert.equal(after.choices.length, 0);
    assert.equal(after.funds, player.funds);
    assert.equal(after.roundStats.purchases, player.roundStats.purchases);
    assert.equal(after.rngState, player.rngState);
    assert.equal(confirmChoice(resolved, 0, choice.id, badge.id), resolved);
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
    const locked = lockFormation(acquireEquipment(start, 0, badge, "GRANT"), 1, "TIMEOUT");
    const next = settleBatch(locked, victory(locked));
    const choice = currentDecision(next, 0);
    assert.equal(choice.source, ingeniousDesign.id);
    const resolved = confirmChoice(next, 0, choice.id, "shield");
    assert.deepEqual(
        resolved.players[0].inventory.equipment.filter(Boolean).map((item) => item.definition.id),
        ["upgraded-badge", "shield"],
    );
});
