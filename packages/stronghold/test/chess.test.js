import assert from "node:assert/strict";
import { test } from "node:test";
import { acquireChess, acquireEquipment, copyChess, equip } from "arkbattle-stronghold/core";
import { leithanienDrum } from "arkbattle-stronghold/content";
import { golden, makeMatch, normal, operator, pool } from "./helpers.js";

test("copying an elite preserves its form and gives each operator its own worn equipment", () => {
    const unit = operator("unit");
    const start = makeMatch({ definition: { operatorPool: pool([unit]) } });
    const player = start.players[0].ref;
    const held = acquireChess(start, player, golden(unit));
    const [original] = player.get(held).board.chess.values();
    const granted = acquireEquipment(held, player, normal(leithanienDrum), "GRANT");
    const drum = player.get(granted).board.backpack[0];
    const equipped = equip(granted, player, drum.id, original.ref.id, 0);
    const copied = copyChess(equipped, player, original.ref.id);
    const units = [...player.get(copied).board.chess.values()];
    assert.equal(units.length, 2);
    const copy = units.find((item) => item.ref !== original.ref);
    assert.equal(copy.definition, unit);
    assert.equal(copy.form, "GOLDEN");
    assert.equal(original.ref.get(copied).equipment[0], drum);
    assert.notEqual(copy.equipment[0], drum);
    assert.equal(copy.equipment[0].get(copied).form, leithanienDrum.normal);
});
