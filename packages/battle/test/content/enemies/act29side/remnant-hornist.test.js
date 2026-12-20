// Contract: [Remnant Hornist](../../../../../../docs/content/enemies/act29side/remnant-hornist.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("the hornist charges on release and fires a pair before its normal shot is ready", () => {
    const first = target(battle(), [2, 1], { side: { value: "ALLY" } });
    const second = target(first.state, [2, 1], { side: { value: "ALLY" }, layer: { type: "AIR" } });
    const horn = spawnEnemy(second.state, "enemy_1373_ltnhor", "WALK", { destination: null });
    const full = advanceTo(horn.state, 120);
    assert.equal(horn.ref.get(full).skill.sp.value, 2);
    const after = advanceTo(full, 175);
    assert.equal(horn.ref.get(after).skill.sp.value, 0);
    for (const { ref } of [first, second]) {
        assert.equal(ref.get(full).vitality.health.hp - ref.get(after).vitality.health.hp, 150);
    }
});
