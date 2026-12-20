// Contract: [“墓碑”](../../../../../../docs/content/enemies/act12d6/tombstone.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { applyAdjustment } from "../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../dist/core/common/modifier.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { setMaxHpContribution } from "../../../../dist/core/unit/capability/vitality/index.js";
import { update } from "../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

const spawn = () => spawnEnemy(battle(), "enemy_2008_flking", "WALK", { destination: null });
const ally = { side: { value: "ALLY" } };
const hp = (state, unit) => unit.ref.get(state).vitality.health.hp;
const hit = (state, unit, applyWay, type, power) => deal(state, createRequest({
    source: null, target: unit.ref, attackHit: null, applyWay, parameters: { type, attack: { power } },
})).state;

test("Tombstone refreshes without a target and replaces the remainder using max HP at release", () => {
    const enemy = spawn();
    const first = hit(advanceTo(enemy.state, 310), enemy, "MELEE", "TRUE", 5000);
    assert.equal(hp(first, enemy), 60000);
    const casting = update(advanceTo(first, 1232), enemy.ref, setMaxHpContribution({
        id: "test/max-hp", group: null, value: [modifier({ addition: 20000 })],
    }));
    const refreshed = hit(advanceTo(casting, 1240), enemy, "MELEE", "TRUE", 9000);
    assert.equal(hp(refreshed, enemy), 79000);
});

test("Tombstone scales its ranged attack before defense for the primary and airborne splash targets", () => {
    const enemy = spawn();
    const ground = target(enemy.state, [3, 1], { ...ally, vitality: vitality(10000, { defense: attribute(100) }) });
    const air = { ...ally, layer: { type: "AIR" } };
    const corner = target(ground.state, [4.3, 2.3], air);
    const near = target(corner.state, [1, 1], air);
    const end = advanceTo(near.state, 45);
    assert.deepEqual([ground, corner, near].map(unit => hp(end, unit)), [9300, 9200, 10000]);
});

test("Tombstone strikes only its blocker in melee", () => {
    const enemy = spawn();
    const guard = target(enemy.state, [1, 1], {
        ...ally, blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const other = target(guard.state, [2, 1], ally);
    const end = advanceTo(acquire(other.state, guard.ref, enemy.ref), 14);
    assert.deepEqual([guard, other].map(unit => hp(end, unit)), [8000, 10000]);
});

test("Tombstone interrupts windup both at 90% and on recovery", () => {
    const enemy = spawn();
    const guard = target(enemy.state, [2, 1], ally);
    const adjust = (state, delta) => applyAdjustment(state, {
        source: null, killer: null, target: enemy.ref, delta,
    }).state;
    const low = adjust(advanceTo(guard.state, 5), -6000);
    const recovered = adjust(advanceTo(low, 110), 1);
    assert.equal(hp(advanceTo(recovered, 150), guard), 10000);
    assert.equal(hp(advanceTo(recovered, 250), guard), 9200);
});
