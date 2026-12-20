// Contract: [澪](../../../../../../docs/content/enemies/act44side/mio.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Mio charges once per pair and both outputs of PowerAttack use the paid multiplier", () => {
    const enemy = spawnEnemy(battle(), "enemy_10118_ymgprc", "WALK", { destination: null });
    const guard = target(enemy.state, [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const sp = state => enemy.ref.get(state).skill.sp.value;
    const loss = state => 10000 - guard.ref.get(state).vitality.health.hp;
    const regular = advanceTo(guard.state, 40);
    assert.deepEqual([sp(regular), loss(regular)], [1, 777 * 2]);
    const windup = advanceTo(regular, 280);
    assert.deepEqual([sp(windup), loss(windup)], [0, 777 * 6]);
    const first = advanceTo(windup, 293);
    assert.equal(loss(first), 777 * 7.5);
    const last = advanceTo(first, 308);
    assert.deepEqual([sp(last), loss(last)], [0, 777 * 9]);
});
