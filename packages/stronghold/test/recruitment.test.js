import assert from "node:assert/strict";
import { test } from "node:test";
import { createMatchState, purchase, quotePurchase } from "arkbattle-stronghold";

const operator = {
    id: "normal",
    normalId: "normal",
    tier: 3,
    isGolden: false,
    operatorId: "operator",
    configuration: {
        elite: 2,
        level: 1,
        skillIndex: 1,
        skillLevel: 4,
        potential: 1,
        trust: 0,
        module: null,
    },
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
            level: 3,
            upgradePrice: 11,
            refreshPrice: 1,
            freeRefreshes: 0,
            specialRefreshes: 0,
            slots,
        },
        strategy,
    };
    return createMatchState({
        definition: {
            modeId: "mode_multi_abyss",
            stageId: "test",
            rounds: [{ specialPreparation: false, bossId: null }],
            enemyTypes: [],
            covenants: new Set(["INVESTOR"]),
            benchSize: 10,
            equipmentSlots: 5,
            initialDeploymentLimit: 8,
        },
        players: [player, player],
        encounter: { enemies: new Map() },
        selection: null,
        seed: 37,
    });
}

test("a purchase rechecks the quoted slot and only delivers that copy", () => {
    const match = openShop([recruit(operator), recruit(operator), equipment({ id: "item" }, 0)]);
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
    assert.equal(inventory.equipment[0].definition.id, "item");
    assert.equal(funds, 7);
    assert.equal(roundStats.purchases, 2);
    assert.equal(roundStats.acquired, 1);
    assert.equal(free.players[1], match.players[1]);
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
