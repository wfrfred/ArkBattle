// Contract: [Remnant Drummer](../../../../../../docs/content/enemies/act29side/remnant-drummer.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("the drummer can cast without a target and samples its wider circle on the beat without charging itself", () => {
    const bait = target(battle(), [2, 1], { side: { value: "ALLY" } });
    const drum = spawnEnemy(bait.state, "enemy_1376_ltndru", "WALK", { destination: null });
    const full = advanceTo(drum.state, 85);
    assert.equal(drum.ref.get(full).skill.sp.value, 2);
    const cast = advanceTo(remove(full, bait.ref, { reason: "RETREAT" }), 105);
    assert.equal(drum.ref.get(cast).skill.sp.value, 0);
    const late = target(cast, [2.9, 1], { side: { value: "ALLY" }, layer: { type: "AIR" } });
    const pulse = advanceTo(late.state, 125);
    assert.equal(late.ref.get(pulse).vitality.health.hp, 9750);
    assert.equal(drum.ref.get(pulse).skill.sp.value, 0);
});
