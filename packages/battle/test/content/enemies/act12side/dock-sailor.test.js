// Contract: [Dock Sailor](../../../../../../docs/content/enemies/act12side/dock-sailor.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createDeepseaEffect } from "../../../../dist/content/terrain/effects.js";
import { install, remove } from "../../../../dist/core/effect/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo } from "../../../helpers/scenario.js";

test("Dock Sailor checks for water immediately and keeps the drowning clock while dry", () => {
    const enemy = spawnEnemy(battle(), "enemy_1160_hvyslr", "WALK", { destination: null });
    const water = createDeepseaEffect({ damage: 40, attackSpeedModifier: -0.6, moveSpeedMultiplier: 0.6 });
    const hp = state => enemy.ref.get(state).vitality.health.hp;
    const wet = install(enemy.state, enemy.ref, water, effectInitial);
    const first = advanceTo(wet.state, 1);
    assert.equal(hp(first), 8960);
    const dry = advanceTo(remove(first, wet.value, "LEFT_WATER"), 42);
    assert.equal(hp(dry), 8960);
    const again = install(dry, enemy.ref, water, effectInitial).state;
    assert.equal(hp(advanceTo(again, 60)), 8920);
    assert.equal(hp(advanceTo(again, 61)), 7920);
});
