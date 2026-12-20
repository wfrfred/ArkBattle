// Contract: [假想敌：黑云](../../../../../../docs/content/enemies/act1autochess/simulated-black-cloud.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isBound } from "../../../../dist/core/effects/abnormal/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Black Cloud binds three normal flyers, then converts their deaths into a global volley", () => {
    const idle = { destination: null };
    const cloud = spawnEnemy(battle(), "enemy_9009_acfort", "FLY", idle);
    const elite = spawnEnemy(cloud.state, "enemy_1005_yokai_3", "FLY", idle);
    let state = elite.state;
    const drones = [];
    for (let i = 0; i < 4; i++) {
        const drone = spawnEnemy(state, "enemy_1005_yokai_2", "FLY", idle);
        state = drone.state;
        drones.push(drone.ref);
    }
    const sp = (s) => cloud.ref.get(s).skill.sp.value;
    const casting = advanceTo(state, 151);
    assert.equal(isBound(casting, cloud.ref), true);
    assert.ok(drones.every((drone) => !isBound(casting, drone)));
    const marked = advanceTo(casting, 170);
    const captured = drones.filter((drone) => isBound(marked, drone));
    assert.equal(captured.length, 3);
    assert.equal(isBound(marked, elite.ref), false);
    const before = advanceTo(marked, 289);
    assert.equal(isBound(before, cloud.ref), false);
    assert.equal(sp(before), 0);
    const gone = advanceTo(remove(before, cloud.ref, { reason: "RETREAT" }), 291);
    assert.ok(captured.every((drone) => drone.get(gone) && !isBound(gone, drone)));
    const loaded = advanceTo(before, 291);
    assert.equal(sp(loaded), 3);
    assert.ok(captured.every((drone) => !drone.get(loaded)));
    const far = target(loaded, [6, 1], { side: { value: "ALLY" } });
    const firing = advanceTo(far.state, 292);
    assert.equal(sp(firing), 0);
    assert.equal(far.ref.get(advanceTo(firing, 360)).vitality.health.hp, 8050);
});
