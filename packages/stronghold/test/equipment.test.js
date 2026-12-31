import assert from "node:assert/strict";
import { test } from "node:test";
import { leithanienDrum } from "arkbattle-stronghold/content";
import {
    acquireChess,
    acquireEquipment,
    board,
    confirmReplacement,
    equip,
} from "arkbattle-stronghold/core";
import { equipment, makeMatch, normal, operator, pool } from "./helpers.js";

test("a second drum upgrades the worn drum and returns the result to the backpack", () => {
    const carrier = operator("carrier");
    const start = makeMatch({ definition: { operatorPool: pool([carrier]) } });
    const player = start.players[0].ref;
    const ready = acquireChess(start, player, normal(carrier));
    const first = acquireEquipment(ready, player, normal(leithanienDrum), "GRANT");
    const wearing = equip(first, player, 0, 0, 0);
    assert.ok(board.findChess(wearing.players[0].board, 0).equipment[0]);

    const merged = acquireEquipment(wearing, player, normal(leithanienDrum), "GRANT");
    const state = merged.players[0].board;
    assert.equal(board.findChess(state, 0).equipment[0], null);
    assert.deepEqual(
        state.backpack.filter(Boolean).map((ref) => ref.get(merged).form.id),
        [leithanienDrum.golden.id],
    );
});

test("天马之枪与天马之盔在取得第二件时合成为天马之耀", () => {
    const lance = equipment("chess_item_6_01_e_a", { tier: 6 });
    const helm = equipment("chess_item_5_05_e_a", { tier: 5 });
    const glory = equipment("chess_item_6_12_e_a", { tier: 6 });
    const recipes = [
        { materials: [lance.normal.id, helm.normal.id], product: normal(glory), upgrade: false },
    ];
    const start = makeMatch({ definition: { recipes } });
    const player = start.players[0].ref;
    const first = acquireEquipment(start, player, normal(lance), "GRANT");
    const merged = acquireEquipment(first, player, normal(helm), "GRANT");
    assert.deepEqual(
        merged.players[0].board.backpack.filter(Boolean).map((ref) => ref.get(merged).form.id),
        [glory.normal.id],
    );
});

test("cancelling a full-slot replacement keeps both items, confirming destroys only the selected item", () => {
    const carrier = operator("carrier");
    const start = makeMatch({ definition: { operatorPool: pool([carrier]) } });
    const player = start.players[0].ref;
    const ready = acquireChess(start, player, normal(carrier));
    const first = acquireEquipment(ready, player, normal(equipment("first")), "GRANT");
    const second = acquireEquipment(first, player, normal(equipment("second")), "GRANT");
    const full = equip(equip(second, player, 0, 0, 0), player, 1, 0, 1);
    const next = acquireEquipment(full, player, normal(leithanienDrum), "GRANT");
    const proposal = equip(next, player, 2, 0, 1);
    const choice = proposal.players[0].choices[0].id;
    const cancelled = confirmReplacement(proposal, player, choice, false);
    const before = cancelled.players[0].board;
    assert.deepEqual(
        board.findChess(before, 0).equipment.map((ref) => ref.get(cancelled).form.id),
        ["first", "second"],
    );
    assert.equal(before.backpack.find(Boolean).get(cancelled).form.id, leithanienDrum.normal.id);

    const accepted = confirmReplacement(proposal, player, choice, true);
    const after = accepted.players[0].board;
    assert.deepEqual(
        board.findChess(after, 0).equipment.map((ref) => ref.get(accepted).form.id),
        ["first", leithanienDrum.normal.id],
    );
    assert.deepEqual(after.backpack.filter(Boolean), []);
});
