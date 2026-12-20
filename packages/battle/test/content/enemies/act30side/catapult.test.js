// Contract: [Catapult](../../../../../../docs/content/enemies/act30side/catapult.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install } from "../../../../dist/core/effect/index.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";

import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("a shielded snowball still spends the ranged mode and its cross excludes diagonals", () => {
    const enemy = spawnEnemy(battle(), "enemy_1388_wingnt", "WALK", { destination: null });
    const ally = { side: { value: "ALLY" } };
    const center = target(enemy.state, [3, 1], ally);
    const ready = install(center.state, center.ref, blockOnce(), effectInitial).state;
    const cast = advanceTo(ready, 18);
    const edge = target(cast, [3, 2], ally);
    const diagonal = target(edge.state, [4, 2], ally);
    const done = advanceTo(diagonal.state, 190);
    assert.equal(center.ref.get(done).vitality.health.hp, 10000);
    assert.equal(edge.ref.get(done).vitality.health.hp, 8800);
    assert.equal(diagonal.ref.get(done).vitality.health.hp, 10000);
});
