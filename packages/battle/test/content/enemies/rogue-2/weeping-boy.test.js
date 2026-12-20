// Contract: [流泪小子](../../../../../../docs/content/enemies/rogue-2/weeping-boy.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { damage } from "../../../../dist/core/battle/targeting/index.js";
import { isStunned } from "../../../../dist/core/effects/abnormal/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Weeping Boy disappears as the stun breaks engagement and still deals the triggering hit", () => {
    const enemy = spawnEnemy(battle(), "enemy_2034_sythef_2", "WALK", { destination: null });
    const guard = target(enemy.state, [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const visible = state => damage(guard.ref.get(state))(state)(enemy.ref.get(state));
    const windup = advanceTo(guard.state, 24);
    assert.equal(visible(windup), true);
    const hit = advanceTo(windup, 25);
    assert.equal(isStunned(hit, guard.ref), true);
    assert.equal(visible(hit), false);
    assert.equal(guard.ref.get(hit).vitality.health.hp, 9700);
});
