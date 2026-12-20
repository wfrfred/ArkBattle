// Contract: [Field Army Heavy Artillery](../../../../../../docs/content/enemies/main-16/field-army-heavy-artillery.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { remove, setPosition, update } from "../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("the gun must survive impact to ignite a stationary ground area that then outlives it", () => {
    const ally = { side: { value: "ALLY" } };
    const front = target(battle(), [4, 1], ally);
    const gun = spawnEnemy(front.state, "enemy_10122_uacann_2", "WALK");
    const shot = advanceTo(gun.state, 18);
    const kill = state => remove(state, gun.ref, { reason: "DEATH", killer: null });
    assert.equal(front.ref.get(advanceTo(kill(shot), 141)).vitality.health.hp, 9500);

    const near = target(shot, [4.6, 1], { ...ally, vitality: vitality(10000, { resistance: attribute(20) }) });
    const air = target(near.state, [4, 1], { ...ally, layer: { type: "AIR" } });
    const burning = kill(advanceTo(air.state, 42));
    const first = advanceTo(burning, 72);
    assert.equal(front.ref.get(first).vitality.health.hp, 9350);
    const out = update(first, front.ref, setPosition([6, 1]));
    const done = advanceTo(out, 175);
    assert.equal(front.ref.get(done).vitality.health.hp, 9350);
    assert.equal(near.ref.get(done).vitality.health.hp, 9640);
    assert.equal(air.ref.get(done).vitality.health.hp, 10000);
});
