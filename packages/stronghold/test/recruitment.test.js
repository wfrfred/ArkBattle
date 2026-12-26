import assert from "node:assert/strict";
import { test } from "node:test";
import {
    confirmChoice,
    move,
    createMatchState,
    purchase,
    quotePurchase,
} from "arkbattle-stronghold";
import { restoreCovenant } from "arkbattle-stronghold/core";
import {
    investor as investorDefinition,
    czerny,
    leithanienDrum,
    ingeniousDesign,
} from "arkbattle-stronghold/content";

const operator = {
    id: "normal",
    normalId: "normal",
    tier: 3,
    isGolden: false,
    operatorId: "operator",
    configuration: czerny.configuration,
    sellPrice: 1,
    equipmentSlots: 2,
    covenants: [],
    promotion: null,
};

function recruit(definition, price = 3) {
    return { product: { type: "OPERATOR", definition }, price, frozen: false };
}

function equipment(definition, price) {
    return { product: { type: "EQUIPMENT", definition }, price, frozen: false };
}

function openShop(slots, strategy = { id: "standard", command: null }) {
    const player = {
        roster: new Map(
            slots
                .map(({ product }) => product)
                .filter((product) => product.type === "OPERATOR")
                .map(({ definition }) => [definition.id, definition]),
        ),
        lifePoints: 10,
        funds: 10,
        shop: {
            level: 4,
            upgradePrice: 12,
            refreshPrice: 1,
            freeRefreshes: 0,
            specialRefreshes: 0,
            slots,
        },
        strategy,
    };
    return createMatchState({
        definition: {
            matchId: "test",
            versions: { rules: "1", battle: "1" },
            modeId: "mode_multi_abyss",
            stageId: "test",
            rounds: [{ specialPreparation: false, bossId: null }],
            enemyTypes: [],
            covenants: new Set(["INVESTOR"]),
            covenantDefinitions: [investorDefinition],
            shop: {
                equipment: [
                    leithanienDrum,
                    { id: "sword", upgrade: null },
                    { id: "shield", upgrade: null },
                    badge,
                ].map((definition) => ({ definition, price: 2 })),
            },
            benchSize: 10,
            equipmentSlots: 5,
            initialDeploymentLimit: 8,
        },
        players: [player, player],
        encounter: { enemies: new Map() },
        selection: null,
        seed: 3,
    });
}

test("a purchase rechecks the quoted slot and only delivers that copy", () => {
    const match = openShop([recruit(operator), recruit(operator), equipment(leithanienDrum, 0)]);
    const quote = JSON.parse(JSON.stringify(quotePurchase(match, 0, 1)));
    const bought = purchase(match, 0, quote);
    const player = bought.players[0];
    const [chess] = player.inventory.chess.values();
    assert.deepEqual(player.formation.bench.at(-1), { type: "OPERATOR", chess: chess.id });
    assert.equal(player.shop.slots[0], match.players[0].shop.slots[0]);
    assert.equal(player.shop.slots[1], null);
    assert.equal(purchase(bought, 0, quote), bought);

    const free = purchase(bought, 0, quotePurchase(bought, 0, 2));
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
    return {
        ...operator,
        id,
        normalId,
        operatorId: normalId,
        isGolden: id !== normalId,
        covenants: ["INVESTOR"],
    };
}

const badge = { id: "badge", upgrade: { id: "upgraded-badge", upgrade: null } };

function beforeCzerny(third, strategy) {
    const investors = [investor("A"), investor("B"), third].map((chess) => recruit(chess, 0));
    const slots = [recruit(czerny), equipment(badge, 2), ...investors, recruit(operator)];
    let match = openShop(slots, strategy);
    for (const slot of [2, 3, 4]) {
        match = purchase(match, 0, quotePurchase(match, 0, slot));
    }

    const entry = match.players[0].formation.bench[9];
    return move(match, 0, { from: { bench: 9, entry }, to: { tile: [1, 1] } });
}

test("Investor counts distinct operators across board and bench before applying stacks", () => {
    function drums(third, temporary) {
        const match = beforeCzerny(third);
        const balance = { permanent: 99, temporary, claimedMilestones: new Set() };
        const ready = restoreCovenant(match, 0, "INVESTOR", balance);
        const after = purchase(ready, 0, quotePurchase(ready, 0, 0));
        return after.players[0].inventory.equipment.filter(Boolean).map((item) => item.definition);
    }

    assert.deepEqual(drums(investor("golden-A", "A"), 1), [leithanienDrum]);
    assert.deepEqual(drums(investor("C"), 0), [leithanienDrum.upgrade]);
    assert.deepEqual(drums(investor("C"), 1), [leithanienDrum.upgrade, leithanienDrum]);
});

test("Czerny triggers twice, then the free pick can merge without reopening the reward", () => {
    function prepare() {
        const start = beforeCzerny(investor("C"), ingeniousDesign);
        return purchase(start, 0, quotePurchase(start, 0, 1));
    }

    const match = prepare();
    const before = match.players[0];
    const quote = quotePurchase(match, 0, 0);
    const recruited = purchase(match, 0, quote);
    const player = recruited.players[0];
    assert.equal(player.funds, before.funds - 3);
    assert.equal(player.roundStats.purchases, before.roundStats.purchases + 1);
    assert.equal(player.roundStats.acquired, before.roundStats.acquired + 1);
    assert.equal(player.inventory.equipment[1].definition, leithanienDrum.upgrade);

    const [choice] = player.choices;
    assert.deepEqual(choice.options.find((item) => item.id === badge.id).result, {
        type: "REWARD",
        reward: { type: "EQUIPMENT", definition: badge },
    });
    const replay = purchase(prepare(), 0, quote);
    assert.notEqual(player.rngState, before.rngState);
    assert.equal(recruited.players[1], match.players[1]);
    assert.deepEqual(
        choice.options.map((option) => option.price),
        [0, 0, 0],
    );
    assert.deepEqual(
        replay.players[0].choices[0].options.map((option) => option.id),
        choice.options.map((option) => option.id),
    );
    assert.equal(quotePurchase(recruited, 0, 5), null);
    assert.equal(confirmChoice(recruited, 0, choice.id + 1, badge.id), recruited);

    const concurrent = purchase(recruited, 1, quotePurchase(recruited, 1, 0));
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

test("a stale quote cannot spend funds after repricing or fill an occupied bench", () => {
    const offer = recruit(operator);
    const match = openShop([offer, offer]);
    const quote = quotePurchase(match, 0, 0);
    const repriced = openShop([recruit(operator, 2)]);
    assert.equal(purchase(repriced, 0, quote), repriced);

    const player = match.players[0];
    const formation = { ...player.formation, bench: [null] };
    const small = { ...match, players: [{ ...player, formation }] };
    const filled = purchase(small, 0, quotePurchase(small, 0, 1));
    assert.equal(purchase(filled, 0, quote), filled);
});
