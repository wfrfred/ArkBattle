// Contract: [Recidivist](../../../../../../docs/content/enemies/act15d0/recidivist.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { applyParalysis } from "../../../../dist/core/effects/abnormal/index.js";
import { update } from "../../../../dist/core/unit/index.js";
import { hasExecution } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { disappear } from "../../../../dist/core/unit/capability/presence/index.js";
import { resolveDefense } from "../../../../dist/core/unit/capability/vitality/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceUntil, target } from "../../../helpers/scenario.js";

test("a paralyzed ordinary swing keeps confinement, but the warning swing frees selectable prisoners before release", () => {
    const guard = target(battle(), [1.1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const leader = spawnEnemy(guard.state, "enemy_1121_lifbos", "WALK");
    const attacking = state => hasExecution(state, leader.ref, null);
    const first = advanceUntil(leader.state, attacking, 4);
    const hp = state => guard.ref.get(state).vitality.health.hp;
    const warned = advanceUntil(applyParalysis(first, leader.ref, 1), state => hp(state) <= 7600, 600);
    assert.equal(hp(warned), 7600);
    assert.equal(resolveDefense(warned, leader.ref.get(warned)), 700);

    const next = advanceUntil(warned, state => !attacking(state), 90);
    const windup = advanceUntil(next, attacking, 180);
    const prisoner = spawnEnemy(windup, "enemy_1116_liprr", "WALK");
    const absent = spawnEnemy(prisoner.state, "enemy_1116_liprr_2", "WALK");
    const ready = update(absent.state, absent.ref, disappear());
    const interrupted = advanceUntil(applyParalysis(ready, leader.ref, 1), state => !attacking(state), 90);
    assert.equal(hp(interrupted), 7600);
    assert.equal(resolveAttack(interrupted, prisoner.ref.get(interrupted)), 420);
    assert.equal(resolveAttack(interrupted, absent.ref.get(interrupted)), 380);

    const released = advanceUntil(ready, state => hp(state) < 7600, 40);
    assert.equal(hp(released), 6400);
});
