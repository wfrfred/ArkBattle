// Contract: [Water Ninja](../../../../../../docs/content/enemies/act44side/water-ninja.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { installLevitate, isForceDisarmed } from "../../../../dist/core/effects/abnormal/index.js";
import { shiftable, unbalance } from "../../../../dist/core/unit/capability/shifting/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

test("rotation ignores recovery in the first second and ends on later recovery", () => {
    const ninja = spawnEnemy(battle(), "enemy_10116_ymgtop", "WALK", { destination: null });
    const ally = target(ninja.state, [1.5, 1], { side: { value: "ALLY" } });
    const start = advanceTo(ally.state, 301);
    assert.equal(isForceDisarmed(start, ninja.ref), true);
    const early = unbalance.applyImpulse(start, ninja.ref, [1, 0]).state;
    assert.equal(shiftable.isUnbalanced(ninja.ref.get(early)), true);
    const recovered = advanceUntil(early, state => !shiftable.isUnbalanced(ninja.ref.get(state)), 20);
    const rotating = advanceTo(recovered, 361);
    assert.equal(isForceDisarmed(rotating, ninja.ref), false);
    assert.equal(ally.ref.get(rotating).vitality.health.hp, 10000 - 2 * 720);
    const pushed = unbalance.applyImpulse(rotating, ninja.ref, [1, 0]).state;
    const settled = installLevitate(pushed, ninja.ref, null, 10).state;
    assert.equal(isForceDisarmed(settled, ninja.ref), true);
    const idle = advanceTo(settled, 440);
    assert.equal(isForceDisarmed(idle, ninja.ref), false);
    assert.equal(ally.ref.get(idle).vitality.health.hp, 10000 - 2 * 720);
});
