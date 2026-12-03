import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../helpers/battle.js";
import { distance, path } from "../../../dist/core/battlefield/navigation/query.js";
import { get as getTile } from "../../../dist/core/battlefield/map/map.js";
import { updateTile } from "../../../dist/core/battle/battlefield.js";

test("navigation distance is raw weighted cost, not the smoothed path length", () => {
    let state = battle([], { rows: 1, columns: 4 });
    for (const [x, cost] of [[0, 10], [1, 1000], [3, 500]]) {
        const position = [x, 0];
        state = updateTile(state, position, { ...getTile(state.battlefield.map, position).state, walkCost: cost });
    }
    const nav = state.battlefield.navigation;
    assert.equal(distance(nav, "WALK", [0, 0], [3, 0]), 1011);
    assert.deepEqual([...path(nav, "FLY", [0, 0], [3, 0])], [[0, 0], [3, 0]]);
    assert.equal(distance(nav, "FLY", [0, 0], [3, 0]), 3);
    assert.equal(distance(nav, "WALK", [3, 0], [3, 0]), 0);
    state = updateTile(state, [2, 0], { ...getTile(state.battlefield.map, [2, 0]).state, passability: "NONE" });
    assert.equal(distance(state.battlefield.navigation, "WALK", [0, 0], [3, 0]), null);
    assert.equal(distance(nav, "WALK", [0, 0], [3, 0]), 1011);
    assert.equal(distance(nav, "WALK", [-1, 0], [3, 0]), null);
});
