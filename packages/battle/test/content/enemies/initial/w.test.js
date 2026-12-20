// Contract: [W](../../../../../../docs/content/enemies/initial/w.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { applyAdjustment } from "../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { stun } from "../../../../dist/core/effects/abnormal/index.js";
import { all } from "../../../../dist/core/projectile/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

const ally = { side: { value: "ALLY" } };
const air = { ...ally, layer: { type: "AIR" } };
const spawnW = () => spawnEnemy(battle(), "enemy_1504_cqbw", "WALK", { destination: null });
const hp = (state, unit) => unit.ref.get(state).vitality.health.hp;
const adjust = (state, unit, delta) =>
    applyAdjustment(state, { source: null, killer: null, target: unit.ref, delta }).state;

test("W fires once on the first Attack event and a launched shot survives stun", () => {
    const enemy = spawnW();
    const guard = target(enemy.state, [3, 1], ally);
    const fired = advanceTo(guard.state, 10);
    assert.equal(all(fired).toArray().length, 1);
    assert.equal(hp(advanceTo(fired, 45), guard), 9530);
    const stopped = install(fired, enemy.ref, stun, effectInitial).state;
    assert.equal(hp(advanceTo(stopped, 45), guard), 9530);
});

test("W uses the ready Default C4 before a normal shot and hits only its original input after the fuse", () => {
    const enemy = spawnW();
    const guard = target(advanceTo(enemy.state, 270), [2, 1], ally);
    const other = target(guard.state, [2, 2], ally);
    const attached = advanceTo(other.state, 289);
    assert.equal(all(attached).toArray().length, 1);
    const waiting = advanceTo(attached, 384);
    assert.equal(hp(waiting, guard), 10000);
    const blast = advanceTo(waiting, 385);
    assert.equal(hp(blast, guard), 9154);
    assert.equal(hp(blast, other), 10000);
    assert.equal(hp(advanceTo(blast, 402), guard), 8684);
});

test("W starts C4's next 20 seconds at cast end, independently of normal attacks", () => {
    const enemy = spawnW();
    const guard = target(advanceTo(enemy.state, 270), [2, 1], ally);
    const waiting = advanceTo(guard.state, 1003);
    assert.equal(hp(waiting, guard), 10000 - 846 - 5 * 470);
    assert.equal(all(waiting).toArray().length, 0);
    const next = advanceTo(waiting, 1004);
    assert.equal(all(next).toArray().length, 1);
    assert.equal(hp(advanceTo(next, 1100), guard), 10000 - 2 * 846 - 5 * 470);
});

test("W switches during windup and swaps air forward rather than stably grouping ground targets", () => {
    const enemy = spawnW();
    const first = target(enemy.state, [2, 1], ally);
    const second = target(first.state, [2, 2], ally);
    const guard = target(second.state, [1, 1], {
        ...ally, blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const drone = target(guard.state, [1, 2], air);
    const held = acquire(drone.state, guard.ref, enemy.ref);
    const low = adjust(advanceTo(held, 5), enemy, -6000);
    const blast = advanceTo(low, 120);
    assert.deepEqual([first, second, guard, drone].map(unit => hp(blast, unit)), [10000, 9154, 9154, 9154]);
});

test("W replaces the last air mark with the input and does not refill a lost mark during windup", () => {
    const enemy = spawnW();
    const guard = target(adjust(enemy.state, enemy, -6000), [2, 1], ally);
    const first = target(guard.state, [1, 2], air);
    const second = target(first.state, [2, 2], air);
    const third = target(second.state, [3, 1], air);
    const lost = adjust(advanceTo(third.state, 10), first, -10000);
    const blast = advanceTo(lost, 115);
    assert.deepEqual([guard, second, third].map(unit => hp(blast, unit)), [9154, 9154, 10000]);
});

test("stunning W before attachment prevents C4, after attachment detonates each charge once", () => {
    const enemy = spawnW();
    const guard = target(adjust(enemy.state, enemy, -6000), [2, 1], ally);
    const drone = target(guard.state, [1, 2], air);
    const winding = advanceTo(drone.state, 18);
    const stopped = install(winding, enemy.ref, stun, effectInitial).state;
    assert.equal(hp(advanceTo(stopped, 120), guard), 10000);
    const armed = advanceTo(winding, 19);
    const interrupted = install(armed, enemy.ref, stun, effectInitial).state;
    for (const state of [interrupted, advanceTo(interrupted, 120)]) {
        assert.deepEqual([guard, drone].map(unit => hp(state, unit)), [9154, 9154]);
    }
});
