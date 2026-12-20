// Contract: [Arc Guard](../../../../../../docs/content/enemies/act25side/arc-guard.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { shiftable, unbalance } from "../../../../dist/core/unit/capability/shifting/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil } from "../../../helpers/scenario.js";

test("Arc Guard bleeds by time while unbalanced and stops on recovery", () => {
    const enemy = spawnEnemy(battle(), "enemy_1328_cbjedi", "WALK");
    const hp = state => enemy.ref.get(state).vitality.health.hp;
    for (const force of [2, 4]) {
        const pushed = unbalance.applyImpulse(enemy.state, enemy.ref, [force, 0]).state;
        const moving = advanceTo(pushed, 5);
        assert.equal(hp(pushed) - hp(moving), 800);
        const settled = advanceUntil(moving, state => !shiftable.isUnbalanced(enemy.ref.get(state)), 40);
        assert.equal(hp(advanceTo(settled, settled.tick + 5)), hp(settled));
    }
});
