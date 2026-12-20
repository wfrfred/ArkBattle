// Contract: [杰斯顿·威廉姆斯](../../../../../../docs/content/enemies/act15d0/jesselton.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { isStunned } from "../../../../dist/core/effects/abnormal/index.js";
import { resolveAttackPeriod } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { resolveDefense, resolveResistance } from "../../../../dist/core/unit/capability/vitality/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

const ally = { side: { value: "ALLY" } };
const stationary = { destination: null };
const boss = (level = 0) => spawnEnemy(battle(), "enemy_1516_jakill", "WALK", { ...stationary, level });
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const sp = (state, ref) => ref.get(state).skill.sp.value;
const lethal = (state, ref) => deal(state, createRequest({
    source: null, target: ref, attackHit: null, applyWay: "NONE", attackType: "BUFF",
    parameters: { type: "TRUE", attack: { power: 50000 } },
})).state;

test("warden excludes prison before selecting one normal target and two storm targets", () => {
    const enemy = boss();
    const device = target(enemy.state, [1, 2], { ...ally, tags: { groups: [], filters: ["prison"] } });
    const first = target(device.state, [2, 1], { ...ally, vitality: vitality(10000, { resistance: attribute(50) }) });
    const second = target(first.state, [1, 2], ally);
    const third = target(second.state, [2, 2], ally);
    const charged = advanceTo(third.state, 310);
    assert.equal(sp(charged, enemy.ref), 3);
    assert.equal(hp(charged, first.ref), 8950);
    const casting = advanceTo(charged, 380);
    assert.equal(sp(casting, enemy.ref), 0);
    assert.equal(hp(casting, second.ref), 10000);
    const hit = advanceTo(casting, 420);
    assert.deepEqual([device, first, second, third].map(unit => hp(hit, unit.ref)), [10000, 8600, 9300, 10000]);
    assert.equal(sp(hit, enemy.ref), 0);
    assert.ok(isStunned(hit, first.ref) && isStunned(hit, second.ref));
    assert.equal(isStunned(advanceTo(hit, 510), second.ref), false);
});

test("fatal damage clears partial SP and liberates only prisoners already present at mode entry", () => {
    const enemy = boss(1);
    const guard = target(enemy.state, [2, 1], ally);
    const shot = advanceTo(guard.state, 45);
    assert.equal(resolveResistance(shot, enemy.ref.get(shot)), 70);
    assert.equal(sp(shot, enemy.ref), 1);
    const prisoner = spawnEnemy(shot, "enemy_1116_liprr", "WALK", stationary);
    const start = lethal(prisoner.state, enemy.ref);
    const killer = enemy.ref.get(start);
    assert.equal(sp(start, enemy.ref), 0);
    assert.equal(resolveAttack(start, prisoner.ref.get(start)), 420);
    assert.equal(resolveResistance(start, killer), 20);
    assert.equal(resolveDefense(start, killer), 1400);
    assert.equal(resolveAttackPeriod(killer), 75);
    assert.equal(resolveAttack(start, killer), 1600);
    const late = spawnEnemy(start, "enemy_1116_liprr", "WALK", stationary);
    const halfway = advanceTo(late.state, start.tick + 60);
    assert.ok(Math.abs(hp(halfway, enemy.ref) - 20000) < 400);
    const returned = advanceTo(halfway, start.tick + 125);
    assert.equal(hp(returned, enemy.ref), 40000);
    assert.equal(resolveAttack(returned, late.ref.get(returned)), 280);
    assert.equal(enemy.ref.get(lethal(returned, enemy.ref)), undefined);
});

test("killer needs a blocker and penetration lasts only for both paid hits", () => {
    const enemy = boss();
    const distant = target(lethal(enemy.state, enemy.ref), [2, 1], ally);
    const idle = advanceTo(distant.state, 200);
    assert.equal(hp(idle, distant.ref), 10000);
    const guard = target(idle, [1, 1], {
        ...ally, blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
        vitality: vitality(10000, { defense: attribute(1000) }),
    });
    const charged = advanceUntil(guard.state, state => sp(state, enemy.ref) === 3, 210);
    assert.equal(hp(charged, guard.ref), 8800);
    const first = advanceUntil(charged, state => hp(state, guard.ref) < 8800, 80);
    assert.equal(hp(first, guard.ref), 7800);
    const second = advanceUntil(first, state => hp(state, guard.ref) < 7800, 15);
    assert.equal(hp(second, guard.ref), 6800);
    assert.equal(sp(second, enemy.ref), 0);
    const normal = advanceUntil(second, state => sp(state, enemy.ref) === 1, 80);
    assert.equal(hp(normal, guard.ref), 6400);
});
