// Contract: [Snow Child](../../../../../../docs/content/enemies/act46side/snow-child.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { updateTile } from "../../../../dist/core/battle/battlefield.js";
import { get } from "../../../../dist/core/battlefield/map/map.js";
import { unbalance } from "../../../../dist/core/unit/capability/shifting/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo } from "../../../helpers/scenario.js";

test("only highland contacts damage Snow Child, with a cooldown across separate pushes", () => {
    const snow = spawnEnemy(battle(), "enemy_10138_xdsnow", "WALK", { destination: null });
    function wall(elevation) {
        return updateTile(snow.state, [2, 1], {
            ...get(snow.state.battlefield.map, [2, 1]).state, elevation,
            collision: { type: "BOX", offset: [0, 0], halfExtents: [0.5, 0.5] },
        });
    }
    const push = state => advanceTo(unbalance.applyImpulse(state, snow.ref, [20, 0]).state, state.tick + 5);
    assert.equal(snow.ref.get(push(wall("LOWLAND"))).vitality.health.hp, 5500);
    const hit = push(wall("HIGHLAND"));
    assert.equal(snow.ref.get(hit).vitality.health.hp, 500);
    assert.equal(snow.ref.get(push(hit)).vitality.health.hp, 500);
    assert.equal(snow.ref.get(push(advanceTo(hit, 155))), undefined);
});
