// Contract: [碎骨](../../../../../../docs/content/enemies/initial/skullshatterer.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { applyAdjustment } from "../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { invisible } from "../../../../dist/core/effects/visibility.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { resolveDefense } from "../../../../dist/core/unit/capability/vitality/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

const ally = { side: { value: "ALLY" }, vitality: vitality(10000, { defense: attribute(100) }) };

test("one grenade hits the now-invisible primary and airborne corner once each and leaves a temporary defense penalty", () => {
    const enemy = spawnEnemy(battle(), "enemy_1500_skulsr", "WALK", { destination: null });
    const center = target(enemy.state, [3, 1], ally);
    const corner = target(center.state, [4.3, 2.3], { ...ally, layer: { type: "AIR" } });
    const hidden = install(advanceTo(corner.state, 17), center.ref, invisible, effectInitial);
    const hit = advanceTo(hidden.state, 40);
    for (const unit of [center.ref, corner.ref]) {
        assert.equal(unit.get(hit).vitality.health.hp, 9840);
        assert.equal(resolveDefense(hit, unit.get(hit)), 50);
    }
    const expired = advanceTo(remove(hit, enemy.ref, { reason: "DEATH", killer: null }), 190);
    assert.equal(resolveDefense(expired, center.ref.get(expired)), 100);
});

test("blocked Skullshatterer strikes only the blocker at full power", () => {
    const enemy = spawnEnemy(battle(), "enemy_1500_skulsr", "WALK");
    const guard = target(enemy.state, [1, 1], {
        ...ally, blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const neighbor = target(guard.state, [2, 1], ally);
    const hit = advanceTo(acquire(neighbor.state, guard.ref, enemy.ref), 63);
    assert.equal(guard.ref.get(hit).vitality.health.hp, 9100);
    assert.equal(neighbor.ref.get(hit).vitality.health.hp, 10000);
});

test("Ignite interrupts windup at half HP and healing restores base attack", () => {
    const enemy = spawnEnemy(battle(), "enemy_1500_skulsr", "WALK", { destination: null });
    const center = target(enemy.state, [3, 1], ally);
    const request = { target: enemy.ref, source: null, killer: null };
    const half = applyAdjustment(advanceTo(center.state, 10), { ...request, delta: -5250 });
    const interrupted = advanceTo(half.state, 35);
    assert.equal(resolveAttack(interrupted, enemy.ref.get(interrupted)), 1500);
    assert.equal(center.ref.get(interrupted).vitality.health.hp, 10000);
    const healed = advanceTo(applyAdjustment(interrupted, { ...request, delta: 1 }).state, 36);
    assert.equal(resolveAttack(healed, enemy.ref.get(healed)), 1000);
});
