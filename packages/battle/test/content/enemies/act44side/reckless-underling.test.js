// Contract: [Reckless Underling](../../../../../../docs/content/enemies/act44side/reckless-underling.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { installLevitate, isStunned } from "../../../../dist/core/effects/abnormal/index.js";
import { shiftable, unbalance } from "../../../../dist/core/unit/capability/shifting/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil } from "../../../helpers/scenario.js";

test("Reckless Underling is stunned for three seconds starting when forced movement ends", () => {
    const enemy = spawnEnemy(battle(), "enemy_10112_ymgds", "WALK");
    const pushed = unbalance.applyImpulse(enemy.state, enemy.ref, [2, 0]).state;
    const moving = advanceTo(pushed, 3);
    assert.equal(isStunned(moving, enemy.ref), false);
    const settled = advanceUntil(moving, state => !shiftable.isUnbalanced(enemy.ref.get(state)), 30);
    assert.equal(isStunned(settled, enemy.ref), true);
    assert.equal(isStunned(advanceTo(settled, settled.tick + 90), enemy.ref), false);
});

test("Reckless Underling stuns itself when levitation ends a push before the first movement", () => {
    const enemy = spawnEnemy(battle(), "enemy_10112_ymgds", "WALK");
    const pushed = unbalance.applyImpulse(enemy.state, enemy.ref, [2, 0]).state;
    assert.equal(shiftable.isUnbalanced(enemy.ref.get(pushed)), true);
    assert.equal(isStunned(pushed, enemy.ref), false);
    const lifted = installLevitate(pushed, enemy.ref, null, 30).state;
    assert.equal(shiftable.isUnbalanced(enemy.ref.get(lifted)), false);
    assert.equal(isStunned(lifted, enemy.ref), true);
});
