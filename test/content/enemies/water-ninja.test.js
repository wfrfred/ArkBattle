// Contract: [Water Ninja](../../../docs/content/enemies/water-ninja.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isForceDisarmed } from "../../../dist/core/effects/abnormal/index.js";
import { shiftable, unbalance } from "../../../dist/core/unit/capability/shifting/index.js";
import { battle } from "../../helpers/battle.js";
import { spawnEnemy } from "../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../helpers/scenario.js";

test("rotation damages nearby allies every second until the ninja recovers balance", () => {
    const ninja = spawnEnemy(battle(), "enemy_10116_ymgtop", "WALK", { destination: null });
    const ally = target(ninja.state, [1.5, 1], { side: { value: "ALLY" } });
    const start = advanceTo(ally.state, 301);
    assert.equal(isForceDisarmed(start, ninja.ref), true);
    const rotating = advanceTo(start, 361);
    assert.equal(isForceDisarmed(rotating, ninja.ref), false);
    assert.equal(ally.ref.get(rotating).vitality.health.hp, 10000 - 2 * 720);
    const pushed = unbalance.applyImpulse(rotating, ninja.ref, [1, 0]).state;
    const settled = advanceUntil(pushed, state => !shiftable.isUnbalanced(ninja.ref.get(state)), 20);
    assert.equal(isForceDisarmed(settled, ninja.ref), true);
    const idle = advanceTo(settled, 440);
    assert.equal(isForceDisarmed(idle, ninja.ref), false);
    assert.equal(ally.ref.get(idle).vitality.health.hp, 10000 - 2 * 720);
});
