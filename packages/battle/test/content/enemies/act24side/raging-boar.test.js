// Contract: [Raging Boar](../../../../../../docs/content/enemies/act24side/raging-boar.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { unbalance } from "../../../../dist/core/unit/capability/shifting/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("a boar crashes once on autonomous contact, never on a forced pass", () => {
    const boar = spawnEnemy(battle(), "enemy_1309_mhboar_2", "WALK");
    const ally = target(boar.state, [1.8, 1], { side: { value: "ALLY" } });
    const pushed = unbalance.applyImpulse(ally.state, boar.ref, [4, 0]).state;
    assert.equal(ally.ref.get(advanceTo(pushed, 30)).vitality.health.hp, 10000);
    assert.equal(ally.ref.get(advanceTo(ally.state, 30)).vitality.health.hp, 10000 - 800 * 0.4);
});
