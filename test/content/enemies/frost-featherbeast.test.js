// Contract: [Frost Featherbeast](../../../docs/content/enemies/frost-featherbeast.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { duration, install } from "../../../dist/core/effect/index.js";
import { isBlockFree, stun } from "../../../dist/core/effects/abnormal/index.js";
import { resolve } from "../../../dist/core/unit/attribute.js";
import { shiftable, unbalance } from "../../../dist/core/unit/capability/shifting/index.js";
import { battle } from "../../helpers/battle.js";
import { effectInitial } from "../../helpers/effect.js";
import { spawnEnemy } from "../../helpers/enemy.js";
import { advanceTo, advanceUntil, near } from "../../helpers/scenario.js";

test("the featherbeast retries its speed switch after settling under stun", () => {
    const bird = spawnEnemy(battle(), "enemy_10141_xdpeng_2", "WALK");
    const pushed = unbalance.applyImpulse(bird.state, bird.ref, [1, 0]).state;
    const stunned = install(pushed, bird.ref, stun, { ...effectInitial, expiration: duration(20) }).state;
    const settled = advanceUntil(stunned, state => !shiftable.isUnbalanced(bird.ref.get(state)), 12);
    assert.equal(isBlockFree(settled, bird.ref), false);
    const switching = advanceUntil(settled, state => bird.ref.get(state).action.actions.get("switch").execution !== null, 20);
    const before = advanceTo(switching, switching.tick + 49);
    assert.equal(isBlockFree(before, bird.ref), false);
    const fast = advanceTo(before, before.tick + 1);
    assert.equal(isBlockFree(fast, bird.ref), true);
    const self = bird.ref.get(fast);
    near(resolve(self.definition.locomotion.speed, self.locomotion.speed, fast, self) * 30, 1.4);
});
