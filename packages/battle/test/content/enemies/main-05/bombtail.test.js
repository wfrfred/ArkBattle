// Contract: [Bombtail](../../../../../../docs/content/enemies/main-05/bombtail.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { duration, install } from "../../../../dist/core/effect/index.js";
import { silence, stun } from "../../../../dist/core/effects/abnormal/index.js";
import { resolve } from "../../../../dist/core/unit/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";

test("a silenced Bombtail drops one square blast across both layers then doubles speed", () => {
    const drone = spawnEnemy(battle(), "enemy_1040_bombd", "FLY", { destination: null });
    const muted = install(drone.state, drone.ref, silence, effectInitial).state;
    const center = target(muted, [2, 1], { side: { value: "ALLY" } });
    const corner = target(center.state, [3.3, 2.3], { side: { value: "ALLY" }, layer: { type: "AIR" } });
    const before = advanceTo(corner.state, 46);
    assert.equal(center.ref.get(before).vitality.health.hp, 10000);
    const after = advanceTo(before, 240);
    assert.equal(center.ref.get(after).vitality.health.hp, 9200);
    assert.equal(corner.ref.get(after).vitality.health.hp, 9200);
    const unit = drone.ref.get(after);
    near(resolve(unit.definition.locomotion.speed, unit.locomotion.speed, after, unit) * 30, 1.2);
});

test("interrupting the Bombtail windup consumes its only cast before any projectile exists", () => {
    const drone = spawnEnemy(battle(), "enemy_1040_bombd", "FLY", { destination: null });
    const ally = target(drone.state, [2, 1], { side: { value: "ALLY" } });
    const casting = advanceTo(ally.state, 34);
    const stopped = install(casting, drone.ref, stun, { ...effectInitial, expiration: duration(10) });
    const done = advanceTo(stopped.state, 160);
    assert.equal(ally.ref.get(done).vitality.health.hp, 10000);
});
