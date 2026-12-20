// Contract: [Desperate Breadwinner](../../../../../../docs/content/enemies/act51side/desperate-breadwinner.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { target } from "../../../helpers/scenario.js";

test("overlapping Breadwinners protect a flyer once, with no reduction for true damage", () => {
    const air = target(battle(), [2.5, 1], { layer: { type: "AIR" } });
    const one = spawnEnemy(air.state, "enemy_10196_ubba", "WALK");
    const two = spawnEnemy(one.state, "enemy_10196_ubba", "WALK");
    const hit = (state, type) => deal(state, createRequest({
        source: null, target: air.ref, applyWay: "NONE", attackHit: null,
        parameters: { type, attack: { power: 1000 } },
    })).state;
    const first = hit(two.state, "PHYSICAL");
    assert.equal(air.ref.get(first).vitality.health.hp, 9250);
    const second = hit(remove(first, one.ref, { reason: "DEATH", killer: null }), "ARTS");
    assert.equal(air.ref.get(hit(second, "TRUE")).vitality.health.hp, 7500);
});
