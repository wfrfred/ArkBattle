// Contract: [Armorless Union Cleanup Squad](../../../../../../docs/content/enemies/act13side/armorless-union-cleanup-squad.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";

test("Cleanup Squad hits beyond the table radius and boosts only physical damage on its fourth shot", () => {
    const enemy = spawnEnemy(battle([], { columns: 16 }), "enemy_1183_mlasrt", "WALK", { destination: null });
    const ally = target(enemy.state, [13, 1], {
        side: { value: "ALLY" }, elemental: elemental(allyBursts),
    });
    const charged = advanceTo(ally.state, 450);
    assert.equal(ally.ref.get(charged).vitality.health.hp, 7900);
    near(ally.ref.get(charged).elemental.ep.EROSION, 265);
    const hit = advanceTo(charged, 540);
    assert.equal(ally.ref.get(hit).vitality.health.hp, 6850);
    near(ally.ref.get(hit).elemental.ep.EROSION, 20);
});
