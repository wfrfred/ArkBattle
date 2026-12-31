import assert from "node:assert/strict";
import { test } from "node:test";
import { applyInput, currentDecision } from "arkbattle-stronghold";
import {
    acquireChess,
    acquireEquipment,
    grantLayers,
    lockFormation,
    settleBatch,
} from "arkbattle-stronghold/core";
import {
    czerny,
    investor,
    leithanienDrum,
    ingeniousDesign,
    operatorPrices,
} from "arkbattle-stronghold/content";
import { buy, makeMatch, equipment, operator, pool, normal, victory } from "./helpers.js";

test("buying one operator pays its tier price and leaves the other copy for sale", () => {
    const unit = operator("unit");
    const start = makeMatch({
        funds: 5,
        definition: {
            operatorPool: pool([unit]),
            shop: { prices: new Map([[unit, operatorPrices[unit.tier]]]) },
        },
    });
    const bought = buy(start, 1);
    const { economy, board, shop } = bought.players[0];
    assert.equal(economy.funds, 3);
    assert.equal(board.bench.at(-1).chess.get(bought).definition, unit);
    assert.equal(shop.page.operators[0].product.definition, unit);
    assert.equal(shop.page.operators[1], null);
});

test("promotion offers one free recruit from three operators one tier above the shop", () => {
    const base = operator("base");
    const candidates = ["A", "B", "C"].map((id) => operator(id, { tier: 2 }));
    const start = makeMatch({
        definition: { operatorPool: pool([base, ...candidates]) },
    });
    const player = start.players[0].ref;
    const pair = acquireChess(acquireChess(start, player, normal(base)), player, normal(base));
    const promoted = acquireChess(pair, player, normal(base));
    const choice = currentDecision(promoted, player);
    assert.equal(choice.options.length, 3);
    assert.deepEqual(
        new Set(choice.options.map(({ result }) => result.reward.definition)),
        new Set(candidates),
    );
    assert.ok(choice.options.every((option) => option.price === 0));
    const [option] = choice.options;
    const picked = applyInput(promoted, player, {
        type: "CONFIRM_CHOICE",
        choice: choice.id,
        option: option.id,
    });
    assert.equal(currentDecision(picked, player), undefined);
    assert.ok(
        [...player.get(picked).board.chess.values()].some(
            (item) => item.definition === option.result.reward.definition,
        ),
    );
});

test("three Investors trigger Czerny's drum twice below 100 layers and three times at 100", () => {
    const allies = ["4_19", "5_19", "5_21"].map((id) =>
        operator(`chess_char_${id}_a`, { covenants: [investor.id] }),
    );
    const start = makeMatch({
        definition: { operatorPool: pool([...allies, czerny]), covenants: [investor] },
    });
    const player = start.players[0].ref;
    const active = allies.reduce((match, ally) => acquireChess(match, player, normal(ally)), start);
    function drums(amount) {
        const ready = grantLayers(active, player, ["INVESTOR"], amount, {
            kind: "permanent",
            allowInactive: false,
            budget: null,
        });
        const held = acquireChess(ready, player, normal(czerny));
        return player
            .get(held)
            .board.backpack.filter(Boolean)
            .map((ref) => ref.get(held).form);
    }
    assert.deepEqual(drums(99), [leithanienDrum.golden]);
    assert.deepEqual(new Set(drums(100)), new Set([leithanienDrum.golden, leithanienDrum.normal]));
});

test("Ingenious Design grants a free equipment choice only on the first upgrade of the round", () => {
    const badge = equipment("badge", { golden: { id: "upgraded-badge" } });
    const start = makeMatch({
        strategy: ingeniousDesign,
        definition: { equipmentPool: pool([badge, equipment("A"), equipment("B")]) },
    });
    const player = start.players[0].ref;
    const first = acquireEquipment(start, player, normal(badge), "POOL");
    const merged = acquireEquipment(first, player, normal(badge), "POOL");
    const choice = currentDecision(merged, player);
    assert.equal(choice.options.length, 3);
    assert.ok(choice.options.every((option) => option.price === 0));
    const picked = applyInput(merged, player, {
        type: "CONFIRM_CHOICE",
        choice: choice.id,
        option: choice.options.find(({ result }) => result.reward.definition === badge).id,
    });
    const next = acquireEquipment(picked, player, normal(badge), "POOL");
    assert.equal(
        player.get(next).board.backpack.filter((ref) => ref?.get(next).form === badge.golden)
            .length,
        2,
    );
    assert.equal(currentDecision(next, player), undefined);

    const battle = lockFormation(next, 1, "TIMEOUT");
    const following = settleBatch(battle, victory(battle));
    const third = acquireEquipment(following, player, normal(badge), "POOL");
    const upgraded = acquireEquipment(third, player, normal(badge), "POOL");
    assert.equal(currentDecision(upgraded, player).source, ingeniousDesign.id);
});
