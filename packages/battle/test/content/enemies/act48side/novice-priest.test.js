// Contract: [Novice Priest](../../../../../../docs/content/enemies/act48side/novice-priest.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { remove, setPosition, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("the priest's two death projectiles expire together and only the healing one restores a nearby flyer", () => {
    const priest = spawnEnemy(battle(), "enemy_10156_mncrer", "WALK");
    const air = target(priest.state, [4, 1], { layer: { type: "AIR" } });
    const wounded = deal(air.state, createRequest({
        source: null, target: air.ref, applyWay: "NONE", attackHit: null,
        parameters: { type: "TRUE", attack: { power: 4000 } },
    })).state;
    const before = advanceTo(remove(wounded, priest.ref, { reason: "DEATH", killer: null }), 21);
    assert.equal(before.battlefield.projectiles.size, 2);
    const hit = advanceTo(update(before, air.ref, setPosition([2.15, 1])), 22);
    assert.equal(hit.battlefield.projectiles.size, 0);
    assert.equal(air.ref.get(hit).vitality.health.hp, 7500);
});
