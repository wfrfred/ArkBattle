// Contract: [Makeshift Catapult](../../../../../../docs/content/enemies/act48side/makeshift-catapult.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("the three stones fall back to the input tile and splash independently after target loss", () => {
    const enemy = spawnEnemy(battle(), "enemy_10162_mnctpt", "WALK", { destination: null });
    const ally = { side: { value: "ALLY" } };
    const original = target(enemy.state, [4.4, 1], ally);
    const lost = remove(advanceTo(original.state, 60), original.ref, { reason: "RETREAT" });
    const edge = target(lost, [3.6, 1], ally);
    const outside = target(edge.state, [4.8, 1], ally);
    const first = advanceTo(outside.state, 85);
    assert.equal(edge.ref.get(first).vitality.health.hp, 9250);
    const newcomer = target(first, [4, 1], ally);
    const done = advanceTo(newcomer.state, 108);
    assert.equal(edge.ref.get(done).vitality.health.hp, 7750);
    assert.equal(newcomer.ref.get(done).vitality.health.hp, 8500);
    assert.equal(outside.ref.get(done).vitality.health.hp, 10000);
});
