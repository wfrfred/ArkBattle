// Contract: [Heavy Crossbow Raider](../../../../../../docs/content/enemies/act32side/heavy-crossbow-raider.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { damage } from "../../../../dist/core/battle/targeting/index.js";
import { isStunned } from "../../../../dist/core/effects/abnormal/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("aiming breaks invisibility and the Arts bolt stuns the first contact", () => {
    const enemy = spawnEnemy(battle(), "enemy_1404_msnip", "WALK", { destination: null });
    const ally = target(enemy.state, [4, 1], { side: { value: "ALLY" } });
    const visible = (state) => damage(ally.ref.get(state))(state)(enemy.ref.get(state));
    assert.equal(visible(advanceTo(ally.state, 60)), false);
    const casting = advanceTo(ally.state, 61);
    assert.equal(visible(casting), true);
    const hit = advanceTo(casting, 120);
    assert.equal(ally.ref.get(hit).vitality.health.hp, 9600);
    assert.equal(isStunned(hit, ally.ref), true);
    assert.equal(visible(advanceTo(hit, 225)), true);
    assert.equal(visible(advanceTo(hit, 226)), false);
    assert.equal(isStunned(advanceTo(hit, 269), ally.ref), false);
});
