// Contract: [Unicycle Toy](../../../../../../docs/content/enemies/act35side/unicycle-toy.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { setPosition, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("the pair keeps the original input and fills the second slot at release", () => {
    const enemy = spawnEnemy(battle(), "enemy_10018_sgrobh", "WALK", { destination: null });
    const ally = { side: { value: "ALLY" } };
    const first = target(enemy.state, [2, 1], ally);
    const other = target(first.state, [1, 2], ally);
    const cast = advanceTo(other.state, 20);
    const moved = update(cast, other.ref, setPosition([6, 1]));
    const air = target(moved, [2, 2], { ...ally, layer: { type: "AIR" } });
    const done = advanceTo(air.state, 48);
    assert.equal(first.ref.get(done).vitality.health.hp, 9550);
    assert.equal(other.ref.get(done).vitality.health.hp, 10000);
    assert.equal(air.ref.get(done).vitality.health.hp, 9550);
});
