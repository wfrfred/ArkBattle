// Contract: [Barrier Drone](../../../../../../docs/content/enemies/act28side/barrier-drone.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { setCategory } from "../../../../dist/core/unit/capability/targetable/capability.js";
import { resolveResistance } from "../../../../dist/core/unit/capability/vitality/index.js";
import { remove, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { target } from "../../../helpers/scenario.js";

test("both Barrier Drone variants protect the same device once and exclude their own body", () => {
    const device = target(battle(), [2, 1]);
    const state = update(device.state, device.ref, setCategory("DEVICE"));
    const drone = spawnEnemy(state, "enemy_1355_mrfly", "FLY");
    assert.equal(resolveResistance(drone.state, drone.ref.get(drone.state)), 40);

    const second = spawnEnemy(drone.state, "enemy_1355_mrfly_2", "FLY");
    assert.equal(resolveResistance(second.state, drone.ref.get(second.state)), 70);
    assert.equal(resolveResistance(second.state, device.ref.get(second.state)), 30);
    const muted = install(second.state, drone.ref, silence, effectInitial).state;
    assert.equal(resolveResistance(muted, device.ref.get(muted)), 30);
    const gone = remove(muted, second.ref, { reason: "EXIT" });
    assert.equal(resolveResistance(gone, device.ref.get(gone)), 0);
});
