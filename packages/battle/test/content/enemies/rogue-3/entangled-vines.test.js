// Contract: [纠缠藤蔓](../../../../../../docs/content/enemies/rogue-3/entangled-vines.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { duration, install } from "../../../../dist/core/effect/index.js";
import { isStunned, stun } from "../../../../dist/core/effects/abnormal/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

function vines() {
    return spawnEnemy(battle(), "enemy_2052_smgia", "WALK", { destination: null });
}

test("two ordinary swings charge a fifteen-second stun that grants no SP", () => {
    const enemy = vines();
    const guard = target(enemy.state, [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const charged = advanceTo(guard.state, 120);
    assert.equal(enemy.ref.get(charged).skill.sp.value, 2);
    assert.equal(isStunned(charged, guard.ref), false);
    const hit = advanceTo(charged, 205);
    assert.equal(enemy.ref.get(hit).skill.sp.value, 0);
    assert.equal(guard.ref.get(hit).vitality.health.hp, 6400);
    const alone = remove(hit, enemy.ref, { reason: "RETREAT" });
    assert.equal(isStunned(advanceTo(alone, 640), guard.ref), true);
    assert.equal(isStunned(advanceTo(alone, 655), guard.ref), false);
});

test("vines halve incoming stun duration", () => {
    const enemy = vines();
    const hit = install(enemy.state, enemy.ref, stun, {
        ...effectInitial, expiration: duration(60), resistable: true,
    }).state;
    assert.equal(isStunned(advanceTo(hit, 29), enemy.ref), true);
    assert.equal(isStunned(advanceTo(hit, 31), enemy.ref), false);
});

test("only environmental damage opens fragility for subsequent hits and refreshes it", () => {
    const enemy = vines();
    const hit = (state, nature) => deal(state, createRequest({
        source: null, target: enemy.ref, nature, applyWay: "NONE", attackHit: null,
        parameters: { type: "TRUE", attack: { power: 100 } },
    })).state;
    const first = hit(hit(enemy.state, "DAMAGE"), "ENVIRONMENT");
    const refreshed = hit(advanceTo(first, 150), "ENVIRONMENT");
    const amplified = hit(advanceTo(refreshed, 310), "DAMAGE");
    const hp = state => enemy.ref.get(state).vitality.health.hp;
    assert.equal(hp(first), 89800);
    assert.equal(hp(refreshed), 89600);
    assert.equal(hp(amplified), 89400);
    assert.equal(hp(hit(advanceTo(amplified, 460), "DAMAGE")), 89300);
});
