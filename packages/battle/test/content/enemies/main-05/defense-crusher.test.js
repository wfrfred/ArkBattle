// Contract: [Defense Crusher](../../../../../../docs/content/enemies/main-05/defense-crusher.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { isStunned, silence } from "../../../../dist/core/effects/abnormal/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Defense Crusher charges on release through a blocked hit and pays before the stun swing", () => {
    const enemy = spawnEnemy(battle(), "enemy_1045_hammer", "WALK", { destination: null });
    const guard = target(enemy.state, [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const sp = state => enemy.ref.get(state).skill.sp.value;
    const protectedGuard = install(guard.state, guard.ref, blockOnce(), effectInitial).state;
    const charged = advanceTo(protectedGuard, 135);
    assert.equal(guard.ref.get(charged).vitality.health.hp, 9000);
    assert.equal(sp(charged), 2);
    const silenced = install(charged, enemy.ref, silence, effectInitial).state;
    const basic = advanceTo(silenced, 240);
    assert.equal(sp(basic), 2);
    assert.equal(isStunned(basic, guard.ref), false);

    const windup = advanceTo(charged, 212);
    assert.equal(sp(windup), 0);
    assert.equal(isStunned(windup, guard.ref), false);
    const stunned = advanceTo(windup, 240);
    assert.equal(sp(stunned), 0);
    assert.equal(isStunned(stunned, guard.ref), true);
    assert.equal(isStunned(advanceTo(stunned, 450), guard.ref), false);
});
