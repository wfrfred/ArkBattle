// Contract: [Sarkaz Paradox Brute](../../../../../../docs/content/enemies/main-12/sarkaz-paradox-brute.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("AOEAttack replaces the first hit once and centers its ground cross on the blocker", () => {
    const enemy = spawnEnemy(battle(), "enemy_1320_wdrrl_2", "WALK", { destination: null });
    const ally = { side: { value: "ALLY" } };
    const guard = target(enemy.state, [1.2, 1], {
        ...ally, blocker: { calculateOffset, capacity: 3, rule: blocker.ground, restrictions: [] },
    });
    const edge = target(guard.state, [2.7, 1], ally);
    const diagonal = target(edge.state, [2.2, 2], ally);
    const air = target(diagonal.state, [1.2, 0], { ...ally, layer: { type: "AIR" } });
    const impact = advanceTo(air.state, 23);
    assert.equal(enemy.ref.get(impact).skill.sp.value, 0);
    assert.equal(guard.ref.get(impact).vitality.health.hp, 8200);
    assert.equal(edge.ref.get(impact).vitality.health.hp, 8200);
    assert.equal(diagonal.ref.get(impact).vitality.health.hp, 10000);
    assert.equal(air.ref.get(impact).vitality.health.hp, 10000);
    const second = advanceTo(impact, 100);
    assert.equal(guard.ref.get(second).vitality.health.hp, 7000);
    assert.equal(edge.ref.get(second).vitality.health.hp, 8200);
});
