// Contract: [Pathfinder Sniper](../../../../../../docs/content/enemies/act16side/pathfinder-sniper.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { cancelForUnit } from "../../../../dist/core/unit/capability/action/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Pathfinder Sniper spends at launch and returns to ordinary fire on the same clock", () => {
    const enemy = spawnEnemy(battle(), "enemy_1213_mtrsnp", "WALK", { destination: null });
    const ally = target(enemy.state, [2, 1], { side: { value: "ALLY" } });
    const windup = advanceTo(ally.state, 15);
    const cancelled = cancelForUnit(windup, enemy.ref, "INTERRUPTED");
    assert.equal(enemy.ref.get(cancelled).skill.sp.value, 1);
    const fired = advanceTo(windup, 16);
    assert.equal(enemy.ref.get(fired).skill.sp.value, 0);
    assert.equal(ally.ref.get(fired).vitality.health.hp, 10000);
    assert.equal(ally.ref.get(advanceTo(fired, 108)).vitality.health.hp, 9400);
    assert.equal(ally.ref.get(advanceTo(fired, 109)).vitality.health.hp, 9100);
});
