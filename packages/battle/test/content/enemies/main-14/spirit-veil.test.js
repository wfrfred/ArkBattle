// Contract: [灵幛](../../../../../../docs/content/enemies/main-14/spirit-veil.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Spirit Veil fires at each nearby ground unit in the same attack", () => {
    const ally = { side: { value: "ALLY" } };
    const first = target(battle(), [2, 1], ally);
    const second = target(first.state, [1, 2], ally);
    const far = target(second.state, [4, 1], ally);
    const air = target(far.state, [1, 0], { ...ally, layer: { type: "AIR" } });
    const veil = spawnEnemy(air.state, "enemy_1427_lrnazg", "WALK", { destination: null });
    const after = advanceTo(veil.state, 30);
    assert.deepEqual([first, second, far, air].map(({ ref }) => ref.get(after).vitality.health.hp), [9100, 9100, 10000, 10000]);
});
