// Contract: [targeting](../../../docs/architecture/targeting.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { Hooks } from "../../../dist/core/hook.js";
import { battle, get } from "../../helpers/battle.js";
import { inRange } from "../../../dist/core/battle/targeting/index.js";
import { containsTile, fromTiles } from "../../../dist/core/geometry/range.js";
import { by } from "../../../dist/core/common/predicate.js";
import { World } from "../../../dist/core/geometry/coordinate.js";
import { update } from "../../../dist/core/unit/operations.js";
import { ref } from "../../../dist/core/unit/query.js";
import { appear, disappear } from "../../../dist/core/unit/capability/presence/index.js";

test("tile targeting rounds the current root position independently of hitbox, occupancy and presence", () => {
    const base = { id: "unit", hooks: Hooks.empty() };
    const creation = (position, definition = base, initial = {}) => ({
        definition, initial, position, hooks: Hooks.empty(),
    });
    let state = battle([
        creation([2.5, 1.49]),
        creation([1.5, 1.49]),
        creation([2.5001, 1]),
        creation([2, 1.5]),
        creation([3, 1], { ...base, hitbox: { shape: { type: "CIRCLE", offset: [-1, 0], radius: 0.1 } } }),
        creation([3, 1], { ...base, occupancy: { slot: "OCCUPANT" }, presence: {} },
            { occupancy: { tile: [2, 1], direction: "RIGHT" } }),
        creation([2, 1], { ...base, presence: {} }),
        creation([2.49, 1], { ...base, hitbox: { shape: { type: "CIRCLE", offset: [2, 0], radius: 0.1 } } }),
    ]);
    assert.deepEqual(get(state, 5).occupancy.tile, [2, 1]);
    assert.deepEqual(get(state, 5).position, [3, 1]);
    const rootTile = unit => World.toTile(unit.position);
    const within = by(rootTile, containsTile([2, 0], [[1, 0]], "UP"));
    const geometric = inRange([2, 0], fromTiles([[1, 0]], "UP"));
    for (const id of [0, 1, 6, 7]) assert.equal(within(get(state, id)), true);
    for (const id of [2, 3, 4, 5]) assert.equal(within(get(state, id)), false);
    assert.equal(geometric(get(state, 4)), true);
    assert.equal(geometric(get(state, 7)), false);
    state = update(state, ref(get(state, 6)), disappear());
    assert.equal(get(state, 6).presence.present, false);
    assert.equal(within(get(state, 6)), true);
    state = update(state, ref(get(state, 5)), appear([2, 1]));
    assert.deepEqual(get(state, 5).occupancy.tile, [2, 1]);
    assert.equal(within(get(state, 5)), true);
    assert.equal(by(rootTile, containsTile([2, 0], [], "UP"))(get(state, 5)), false);
});
