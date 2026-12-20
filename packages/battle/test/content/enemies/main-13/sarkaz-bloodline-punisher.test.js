// Contract: [Sarkaz Bloodline Punisher](../../../../../../docs/content/enemies/main-13/sarkaz-bloodline-punisher.md).
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { isStunned, silence } from "../../../../dist/core/effects/abnormal/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";
import assert from "node:assert/strict";
import { test } from "node:test";

test("three normal releases arm the next swing, silence keeps it charged and the skill stuns on hit", () => {
    const enemy = spawnEnemy(battle(), "enemy_1362_dfat", "WALK", { destination: null });
    const guard = target(enemy.state, [1, 1], {
        side: { value: "ALLY" },
        blocker: { capacity: 1, calculateOffset, rule: blocker.ground, restrictions: [] },
    });
    const charged = advanceTo(acquire(guard.state, guard.ref, enemy.ref), 270);
    assert.equal(enemy.ref.get(charged).skill.sp.value, 3);
    const silenced = advanceTo(install(charged, enemy.ref, silence, effectInitial).state, 380);
    assert.equal(enemy.ref.get(silenced).skill.sp.value, 3);
    assert.equal(isStunned(silenced, guard.ref), false);
    const windup = advanceTo(charged, 377);
    assert.equal(enemy.ref.get(windup).skill.sp.value, 0);
    assert.equal(isStunned(windup, guard.ref), false);
    const hit = advanceTo(windup, 378);
    assert.equal(isStunned(hit, guard.ref), true);
    assert.equal(guard.ref.get(hit).vitality.health.hp, 5200);
    assert.equal(isStunned(advanceTo(hit, 498), guard.ref), false);
});

test("the advanced punisher immediately leaves a Generous Gift when no delay is configured", () => {
    const enemy = spawnEnemy(battle(), "enemy_1362_dfat_2", "WALK");
    const next = remove(enemy.state, enemy.ref, { reason: "DEATH", killer: null });
    assert.equal(next.schedule.waiting.wave[0].get(next).definition.id, "enemy_1221_dzomg_2");
});
