// Contract: [Dazzling Chef](../../../../../../docs/content/enemies/act53side/dazzling-chef.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { resolveResistance } from "../../../../dist/core/unit/capability/vitality/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { target } from "../../../helpers/scenario.js";

test("Dazzling Chef keeps the ground aura on herself and nearby ground allies through silence", () => {
    const ground = target(battle(), [2, 1]);
    const air = target(ground.state, [2, 1], { layer: { type: "AIR" } });
    const chef = spawnEnemy(air.state, "enemy_10229_agactr_2", "WALK");
    const state = install(chef.state, chef.ref, silence, effectInitial).state;
    assert.equal(resolveSpeed(chef.ref.get(state)), 150);
    assert.equal(resolveResistance(state, chef.ref.get(state)), 45);
    assert.equal(resolveResistance(state, ground.ref.get(state)), 25);
    assert.equal(resolveResistance(state, air.ref.get(state)), 0);
    const gone = remove(state, chef.ref, { reason: "DEATH", killer: null });
    assert.equal(resolveResistance(gone, ground.ref.get(gone)), 0);
});
