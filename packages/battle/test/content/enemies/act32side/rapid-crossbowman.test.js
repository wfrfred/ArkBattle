// Contract: [Rapid Crossbowman](../../../../../../docs/content/enemies/act32side/rapid-crossbowman.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create as modifier } from "../../../../dist/core/common/modifier.js";
import { install } from "../../../../dist/core/effect/index.js";
import { disarm, slowDown, stun } from "../../../../dist/core/effects/abnormal/index.js";
import { all } from "../../../../dist/core/projectile/index.js";
import { hasExecution, setSpeedContribution } from "../../../../dist/core/unit/capability/action/index.js";
import { update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

test("a passerby intercepts the volley and interruption only suppresses unlaunched bolts", () => {
    const enemy = spawnEnemy(battle(), "enemy_1403_gunsho", "WALK", { destination: null });
    const ally = { side: { value: "ALLY" } };
    const aim = target(enemy.state, [5, 1], ally);
    const locked = advanceTo(aim.state, 90);
    const passerby = target(locked, [3, 1.25], ally);
    const first = advanceTo(passerby.state, 92);
    const count = (state) => all(state).toArray().length;
    assert.equal(count(first), 1);
    assert.equal(count(advanceTo(first, 95)), 2);
    assert.equal(count(advanceTo(first, 98)), 3);
    const interrupted = install(first, enemy.ref, stun, effectInitial).state;
    const hit = advanceTo(interrupted, 120);
    assert.equal(passerby.ref.get(hit).vitality.health.hp, 9650);
    assert.equal(aim.ref.get(hit).vitality.health.hp, 10000);
    assert.equal(passerby.ref.get(advanceTo(first, 120)).vitality.health.hp, 8950);
});

test("each volley wait samples speed once and the last bolt can outlast the original budget", () => {
    const enemy = spawnEnemy(battle(), "enemy_1403_gunsho_2", "WALK", { destination: null });
    const aim = target(enemy.state, [5, 1], { side: { value: "ALLY" } });
    const atSpeed = (state, speed) => update(state, enemy.ref, setSpeedContribution({
        id: "test/speed", group: null, value: [modifier({ addition: speed - 100 })],
    }));
    const bolt = (state, count) => advanceUntil(state, s => all(s).toArray().length === count, 40);

    function volley(initial, afterFirst) {
        const ready = atSpeed(aim.state, initial);
        const start = advanceUntil(ready, state => hasExecution(state, enemy.ref, null), 70);
        const first = bolt(start, 1);
        const second = bolt(atSpeed(first, afterFirst), 2);
        const third = bolt(second, 3);
        const end = advanceUntil(third, state => state.events.some(e => e.type === "ACTION_FINISHED"), 20);
        return [first, second, third, end].map(state => state.tick - start.tick);
    }

    assert.deepEqual(volley(100, 300), [31, 34, 35, 47]);
    assert.deepEqual(volley(600, 100), [7, 8, 11, 12]);
});

test("slowdown delays the volley cooldown while disarm still permits the independent cast", () => {
    const enemy = spawnEnemy(battle(), "enemy_1403_gunsho", "WALK", { destination: null });
    const aim = target(enemy.state, [5, 1], { side: { value: "ALLY" } });
    const disarmed = install(aim.state, enemy.ref, disarm, effectInitial).state;
    const slow = slowDown({ key: "test", ratioPerStack: 0.5, maxStacks: 1 });
    const slowed = install(disarmed, enemy.ref, slow, { ...effectInitial, stackCount: 1 }).state;
    const launched = advanceUntil(slowed, state => all(state).some(() => true), 160);
    assert.equal(launched.tick, 152);
});
