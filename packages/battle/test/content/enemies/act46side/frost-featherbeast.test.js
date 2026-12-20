// Contract: [Frost Featherbeast](../../../../../../docs/content/enemies/act46side/frost-featherbeast.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { installLevitate, isBlockFree } from "../../../../dist/core/effects/abnormal/index.js";
import { resolve } from "../../../../dist/core/unit/attribute.js";
import { hasExecution } from "../../../../dist/core/unit/capability/action/index.js";
import { unbalance } from "../../../../dist/core/unit/capability/shifting/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, near } from "../../../helpers/scenario.js";

test("the featherbeast retries its speed switch after levitation ends the first push", () => {
    const bird = spawnEnemy(battle(), "enemy_10141_xdpeng_2", "WALK");
    const pushed = unbalance.applyImpulse(bird.state, bird.ref, [1, 0]).state;
    const lifted = installLevitate(pushed, bird.ref, null, 12).state;
    assert.equal(hasExecution(lifted, bird.ref, "switch"), false);
    const switching = advanceUntil(lifted, state => hasExecution(state, bird.ref, "switch"), 20);
    const before = advanceTo(switching, switching.tick + 49);
    assert.equal(isBlockFree(before, bird.ref), false);
    const fast = advanceTo(before, before.tick + 1);
    assert.equal(isBlockFree(fast, bird.ref), true);
    const self = bird.ref.get(fast);
    near(resolve(self.definition.locomotion.speed, self.locomotion.speed, fast, self) * 30, 1.4);
});
