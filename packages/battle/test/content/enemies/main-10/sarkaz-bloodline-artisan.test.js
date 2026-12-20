// Contract: [Sarkaz Bloodline Artisan](../../../../../../docs/content/enemies/main-10/sarkaz-bloodline-artisan.md).
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";
import assert from "node:assert/strict";
import { test } from "node:test";

test("a charged artisan keeps striking its blocker without a gun controller", () => {
    const enemy = spawnEnemy(battle(), "enemy_1223_dmech", "WALK", { destination: null });
    const guard = target(enemy.state, [1, 1], {
        side: { value: "ALLY" },
        blocker: { capacity: 1, calculateOffset, rule: blocker.ground, restrictions: [] },
    });
    const state = advanceTo(acquire(guard.state, guard.ref, enemy.ref), 205);
    assert.equal(enemy.ref.get(state).skill.sp.value, 5);
    assert.equal(guard.ref.get(state).vitality.health.hp, 8800);
});
