// Contract: [萨卡兹百夫长](../../../../../../docs/content/enemies/initial/sarkaz-centurion.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

const ally = {
    side: { value: "ALLY" },
    targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0), restrictions: [] },
};

test("Centurion locks the ground targets at windup and cannot add a late arrival", () => {
    const enemy = spawnEnemy(battle(), "enemy_1501_demonk", "WALK", { destination: null });
    const first = target(enemy.state, [3.3, 1], {
        ...ally, vitality: vitality(10000, { resistance: attribute(50) }),
    });
    const outside = target(first.state, [4, 1], ally);
    const air = target(outside.state, [2, 1], { ...ally, layer: { type: "AIR" } });
    const late = target(advanceTo(air.state, 15), [1, 2], ally);
    const impact = advanceTo(late.state, 40);
    assert.equal(first.ref.get(impact).vitality.health.hp, 9650);
    assert.equal(late.ref.get(impact).vitality.health.hp, 10000);
    assert.equal(outside.ref.get(impact).vitality.health.hp, 10000);
    assert.equal(air.ref.get(impact).vitality.health.hp, 10000);
});

test("Blocked Centurion keeps the blocker within the two hits despite two newer allies", () => {
    const guard = target(battle(), [1, 1], {
        ...ally, blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const older = target(guard.state, [2, 1], ally);
    const newer = target(older.state, [1, 2], ally);
    const enemy = spawnEnemy(newer.state, "enemy_1501_demonk", "WALK", { level: 1 });
    const impact = advanceTo(acquire(enemy.state, guard.ref, enemy.ref), 40);
    assert.equal(guard.ref.get(impact).vitality.health.hp, 9050);
    assert.equal(older.ref.get(impact).vitality.health.hp, 10000);
    assert.equal(newer.ref.get(impact).vitality.health.hp, 9050);
});
