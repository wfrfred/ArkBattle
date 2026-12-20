// Contract: [Pathfinder Breaker](../../../../../../docs/content/enemies/act16side/pathfinder-breaker.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Pathfinder Breaker splashes a square at impact, then loses ranged fire after two shells", () => {
    const enemy = spawnEnemy(battle(), "enemy_1216_cansld", "WALK", { destination: null });
    const ally = { side: { value: "ALLY" } };
    const primary = target(enemy.state, [2, 1], ally);
    const fired = advanceTo(primary.state, 44);
    assert.equal(enemy.ref.get(fired).skill.sp.value, 1);
    const corner = target(fired, [3.4, 2.35], { ...ally, layer: { type: "AIR" } });
    const outside = target(corner.state, [3.7, 1], ally);
    const impact = advanceTo(outside.state, 52);
    assert.equal(corner.ref.get(impact).vitality.health.hp, 9200);
    assert.equal(outside.ref.get(impact).vitality.health.hp, 10000);
    const empty = advanceTo(impact, 350);
    assert.equal(enemy.ref.get(empty).skill.sp.value, 0);
    assert.equal(primary.ref.get(empty).vitality.health.hp, 8400);
});
