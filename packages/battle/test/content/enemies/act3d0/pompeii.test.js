// Contract: [“庞贝”](../../../../../../docs/content/enemies/act3d0/pompeii.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acquire, calculateOffset, release } from "../../../../dist/core/battle/blocking/index.js";
import { applyAdjustment } from "../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

const ally = {
    side: { value: "ALLY" },
    targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0), restrictions: [] },
};
const guard = { ...ally, blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] } };

test("Pompeii keeps the blocker among four targets and refreshes a single arts burn", () => {
    const tank = target(battle(), [1, 1], { ...guard, vitality: vitality(10000, { resistance: attribute(50) }) });
    const others = [];
    let state = tank.state;
    for (let i = 0; i < 4; i++) {
        const unit = target(state, [2, 1], ally);
        state = unit.state;
        others.push(unit.ref);
    }
    const enemy = spawnEnemy(state, "enemy_1050_lslime", "WALK", { destination: null });
    const twice = advanceTo(acquire(enemy.state, tank.ref, enemy.ref), 160);
    assert.equal(others.filter(unit => unit.get(twice).vitality.health.hp < 10000).length, 3);
    const gone = remove(twice, enemy.ref, { reason: "DEATH", killer: null });
    const later = advanceTo(gone, 364);
    assert.equal(tank.ref.get(gone).vitality.health.hp - tank.ref.get(later).vitality.health.hp, 210);
});

test("reblocking starts a fresh ten-second eruption without killing Pompeii", () => {
    const tank = target(battle(), [1, 1], guard);
    const enemy = spawnEnemy(tank.state, "enemy_1050_lslime", "WALK", { destination: null });
    const first = advanceTo(acquire(enemy.state, tank.ref, enemy.ref), 100);
    const free = release(first, [enemy.ref.get(first).blockable.relation]);
    const again = acquire(free, tank.ref, enemy.ref);
    const nearby = target(advanceTo(again, 299), [1, 1], ally);
    const early = advanceTo(nearby.state, 300);
    assert.equal(nearby.ref.get(early).vitality.health.hp, 10000);
    const late = target(advanceTo(early, 399), [1, 1], ally);
    const blast = advanceTo(late.state, 400);
    assert.equal(late.ref.get(blast).vitality.health.hp, 9000);
    assert.equal(enemy.ref.get(blast).vitality.health.hp, 40000);
});

test("level one Pompeii gains only attack speed at half HP", () => {
    const enemy = spawnEnemy(battle(), "enemy_1050_lslime", "WALK", { level: 1 });
    const request = { target: enemy.ref, source: null, killer: null };
    const half = advanceTo(applyAdjustment(enemy.state, { ...request, delta: -25000 }).state, 1);
    assert.equal(resolveSpeed(enemy.ref.get(half)), 150);
    assert.equal(resolveAttack(half, enemy.ref.get(half)), 350);
    const healed = advanceTo(applyAdjustment(half, { ...request, delta: 1 }).state, 2);
    assert.equal(resolveSpeed(enemy.ref.get(healed)), 100);
});
