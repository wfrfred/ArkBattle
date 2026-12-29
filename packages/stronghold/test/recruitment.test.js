import assert from "node:assert/strict";
import { test } from "node:test";
import {
    applyInput,
    canPurchase,
    currentDecision,
    lockFormation,
    settleBatch,
} from "arkbattle-stronghold";
import {
    acquireChess,
    acquireEquipment,
    battleSettled,
    grantLayers,
    shop,
} from "arkbattle-stronghold/core";
import {
    buy,
    makeMatch,
    equipment,
    operator,
    slot,
    pool,
    victory,
    normal,
    notify,
} from "./helpers.js";
import {
    investor as investorDefinition,
    czerny,
    leithanienDrum,
    ingeniousDesign,
} from "arkbattle-stronghold/content";

const unit = operator("normal", { tier: 3 });
const badge = equipment("badge", { golden: { id: "upgraded-badge" } });

test("a purchase charges the current price and only delivers the selected copy", () => {
    const match = makeMatch({
        funds: 10,
        definition: {
            shop: {
                prices: new Map([
                    [unit, 3],
                    [leithanienDrum, 0],
                ]),
            },
        },
        shop: {
            operators: [slot(unit), slot(unit)],
            equipment: [slot(leithanienDrum)],
        },
    });
    const position = { row: "operators", index: 1 };
    const { product } = shop.getSlot(match.players[0].shop.page, position);
    assert.equal(shop.resolvePurchasePrice(match, match.players[0].ref, product), 3);
    const input = { type: "PURCHASE", position };
    const bought = applyInput(match, match.players[0].ref, input);
    const player = bought.players[0];
    const [chess] = player.board.chess.values();
    assert.deepEqual(player.board.bench.at(-1), { type: "OPERATOR", chess: chess.ref });
    assert.equal(player.shop.page.operators[0], match.players[0].shop.page.operators[0]);
    assert.equal(player.shop.page.operators[1], null);
    assert.equal(applyInput(bought, bought.players[0].ref, input), bought);

    const free = applyInput(bought, bought.players[0].ref, {
        type: "PURCHASE",
        position: { row: "equipment", index: 0 },
    });
    const { board, economy } = free.players[0];
    assert.equal(board.backpack[0].get(free).definition, leithanienDrum);
    assert.equal(economy.funds, 7);
    assert.equal(economy.roundSpent, 3);
    assert.equal(free.players[0].shop.roundPurchases, 2);
    assert.equal(free.players[0].chess.roundGained, 1);
    assert.equal(free.players[0].chess.roundGained + free.players[0].equipment.roundGained, 2);
    assert.equal(free.players[1], match.players[1]);

    const locked = lockFormation(free, 1, "TIMEOUT");
    const next = settleBatch(locked, victory(locked)).players[0];
    assert.equal(next.economy.totalSpent, 3);
    assert.equal(next.economy.roundSpent, 0);
    assert.equal(next.shop.roundPurchases, 0);
    assert.equal(next.chess.roundGained + next.equipment.roundGained, 0);
});

test("promotion recruits distinct unpriced operators one tier above the shop", () => {
    const base = operator("base", { golden: { id: "elite", requiredCopies: 2 } });
    const candidates = ["A", "B", "C"].map((id) => operator(id, { tier: 2 }));
    const start = makeMatch({
        shop: { operators: [slot(base), slot(base)] },
        definition: { operatorPool: pool([base, ...candidates]), promotionOptions: 2 },
    });
    const promoted = buy(buy(start, 0), 1);
    const choice = currentDecision(promoted, start.players[0].ref);
    const selected = choice.options.map(({ result }) => result.reward.definition);
    assert.equal(selected.length, 2);
    assert.equal(new Set(selected).size, 2);
    assert.ok(selected.every((definition) => candidates.includes(definition)));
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
            upgradePrice: level === 4 ? null : 0,
        })),
        prices: new Map([
            [czerny, 3],
            [unit, 3],
            ...investors.map((item) => [item, 0]),
            ...items.map((item) => [item, 2]),
        ]),
    };
    let match = makeMatch({
        funds: 10,
        strategy,
        shop: {
            level: 4,
            operators: [slot(czerny), ...investors.map((unit) => slot(unit)), slot(unit)],
            equipment: [slot(badge)],
        },
        definition: { shop, equipmentPool: pool(items), covenants: [investorDefinition] },
    });
    for (let index = 1; index <= investors.length; index++) {
        match = buy(match, index);
    }
    return applyInput(match, match.players[0].ref, {
        type: "MOVE",
        move: {
            from: { type: "BENCH", index: 9 },
            to: { type: "FIELD", tile: [1, 1], direction: "RIGHT" },
        },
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
        const after = buy(ready, 0);
        return after.players[0].board.backpack.filter(Boolean).map((ref) => ref.get(after).form);
    }

    assert.deepEqual(drums(0), [leithanienDrum.golden]);
    assert.deepEqual(drums(1), [leithanienDrum.golden, leithanienDrum.normal]);
});

test("Tin Man samples Investor before entry and after removing all promotion materials", () => {
    const layers = { kind: "permanent", allowInactive: true, budget: null };
    function trait(amount) {
        return {
            id: "invest-" + amount,
            gain: [
                notify("invest", (match, { player }) =>
                    grantLayers(match, player, ["INVESTOR"], amount, layers),
                ),
            ],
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
        shop: { operators: [slot(tin)] },
    });
    const initial = grantLayers(start, start.players[0].ref, ["INVESTOR"], 100, layers);
    const pair = allies
        .slice(0, 2)
        .reduce((state, unit) => acquireChess(state, state.players[0].ref, normal(unit)), initial);
    const first = acquireChess(pair, pair.players[0].ref, normal(tin));
    const second = acquireChess(first, first.players[0].ref, normal(tin));
    const total = (state) => state.players[0].covenants.get("INVESTOR").permanent;
    assert.equal(total(first) - total(pair), 4);
    assert.equal(total(second) - total(first), 12);

    const merged = buy(second, 0);
    assert.equal(total(merged) - total(second), 8);

    const active = acquireChess(second, second.players[0].ref, normal(allies[2]));
    assert.equal(total(buy(active, 0)) - total(active), 24);
});

test("Czerny triggers twice, then the free pick can merge without reopening the reward", () => {
    function prepare() {
        const start = beforeCzerny(ingeniousDesign);
        return applyInput(start, start.players[0].ref, {
            type: "PURCHASE",
            position: { row: "equipment", index: 0 },
        });
    }

    const match = prepare();
    const before = match.players[0];
    const recruited = buy(match, 0);
    const player = recruited.players[0];
    assert.equal(player.economy.funds, before.economy.funds - 3);
    assert.equal(player.shop.roundPurchases, before.shop.roundPurchases + 1);
    assert.equal(player.chess.roundGained, before.chess.roundGained + 1);
    assert.equal(player.board.backpack[1].get(recruited).form, leithanienDrum.golden);

    const [choice] = player.choices;
    assert.deepEqual(choice.options.find((item) => item.id === badge.normal.id).result, {
        type: "REWARD",
        reward: { ...normal(badge), source: "POOL" },
    });
    const repeated = prepare();
    const replay = buy(repeated, 0);
    assert.notEqual(player.rngState, before.rngState);
    assert.equal(recruited.players[1], match.players[1]);
    assert.ok(choice.options.every((option) => option.price === 0));
    assert.deepEqual(
        replay.players[0].choices[0].options.map((option) => option.id),
        choice.options.map((option) => option.id),
    );
    const position = { row: "operators", index: player.shop.page.operators.length - 1 };
    assert.equal(canPurchase(recruited, player.ref, position), false);
    assert.equal(applyInput(recruited, player.ref, { type: "PURCHASE", position }), recruited);

    const answer = { type: "CONFIRM_CHOICE", choice: choice.id, option: badge.normal.id };
    assert.equal(
        applyInput(recruited, player.ref, { ...answer, choice: choice.id + 1 }),
        recruited,
    );
    const concurrent = buy(recruited, 0, 1);
    assert.equal(concurrent.players[1].economy.funds, recruited.players[1].economy.funds - 3);
    const resolved = applyInput(concurrent, player.ref, answer);
    const after = resolved.players[0];
    assert.equal(after.board.backpack[0].get(resolved).form, badge.golden);
    assert.equal(after.choices.length, 0);
    assert.equal(after.economy.funds, player.economy.funds);
    assert.equal(after.shop.roundPurchases, player.shop.roundPurchases);
    assert.equal(after.rngState, player.rngState);
    assert.equal(applyInput(resolved, player.ref, answer), resolved);
});

test("a first equipment upgrade during settlement opens its reward at the next preparation", () => {
    const grant = notify(
        "grant",
        (state, { player }) => acquireEquipment(state, player, normal(badge), "GRANT"),
        (_, { covenants }) => covenants.some(({ id }) => id === "YAN"),
    );
    const start = makeMatch({
        players: 1,
        strategy: ingeniousDesign,
        definition: {
            covenants: [
                {
                    id: "YAN",
                    tiers: [{ count: 0 }],
                    initialize: (self) => ({
                        ...self,
                        hooks: self.hooks.set(battleSettled, grant),
                    }),
                },
            ],
            equipmentPool: pool(["sword", "shield", "staff"].map((id) => equipment(id))),
        },
    });
    const locked = lockFormation(
        acquireEquipment(start, start.players[0].ref, normal(badge), "GRANT"),
        1,
        "TIMEOUT",
    );
    const next = settleBatch(locked, victory(locked));
    const choice = currentDecision(next, next.players[0].ref);
    assert.equal(choice.source, ingeniousDesign.id);
    const resolved = applyInput(next, next.players[0].ref, {
        type: "CONFIRM_CHOICE",
        choice: choice.id,
        option: "shield",
    });
    assert.deepEqual(
        resolved.players[0].board.backpack.filter(Boolean).map((ref) => ref.get(resolved).form.id),
        ["upgraded-badge", "shield"],
    );
});
