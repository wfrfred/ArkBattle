// Contract: [Icefield Arts Guard](../../../../../../docs/content/enemies/act14side/icefield-arts-guard.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyColdForEnemy, isCold, isFrozen } from "../../../../dist/core/effects/abnormal/index.js";
import { unbalance } from "../../../../dist/core/unit/capability/shifting/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("lethal unbalance loss leaves a delayed blast with different cold rules on each side", () => {
    const guard = spawnEnemy(battle(), "enemy_1191_krgrg", "WALK", {
        overwrittenData: { attributes: { maxHp: { m_defined: true, m_value: 80 } } },
    });
    const ally = target(guard.state, [2, 1], { side: { value: "ALLY" } });
    const enemy = target(ally.state, [1, 2]);
    const air = target(enemy.state, [1, 1], { layer: { type: "AIR" } });
    const cold = applyColdForEnemy(air.state, enemy.ref, null, 90);
    const pushed = unbalance.applyImpulse(cold, guard.ref, [2, 0]).state;
    const before = advanceTo(pushed, 38);
    assert.equal(guard.ref.get(before), undefined);
    assert.equal(ally.ref.get(before).vitality.health.hp, 10000);
    const hit = advanceTo(before, 39);
    assert.equal(ally.ref.get(hit).vitality.health.hp, 9220);
    assert.equal(isCold(hit, ally.ref), true);
    assert.equal(isFrozen(hit, enemy.ref), true);
    assert.equal(enemy.ref.get(hit).vitality.health.hp, 9220);
    assert.equal(air.ref.get(hit).vitality.health.hp, 10000);
});
