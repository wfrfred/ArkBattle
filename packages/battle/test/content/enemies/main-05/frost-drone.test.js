// Contract: [Frost Drone](../../../../../../docs/content/enemies/main-05/frost-drone.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionAttributes } from "../../../../dist/content/common/capabilities.js";
import { step } from "../../../../dist/core/battle/index.js";
import { install, remove } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { setPosition, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { target } from "../../../helpers/scenario.js";

test("Frost Drone halves opposing air attack speed only while in range and unsilenced", () => {
    const ally = target(battle(), [3.5, 1], {
        side: { value: "ALLY" }, layer: { type: "AIR" },
        action: { ...actionAttributes(140, 1), engagementAttack: null, definitions: [] },
    });
    const drone = spawnEnemy(ally.state, "enemy_1042_frostd", "FLY");
    assert.equal(resolveSpeed(ally.ref.get(drone.state)), 70);
    const muted = install(drone.state, drone.ref, silence, effectInitial);
    assert.equal(resolveSpeed(ally.ref.get(muted.state)), 140);
    const active = remove(muted.state, muted.value);
    assert.equal(resolveSpeed(ally.ref.get(active)), 70);
    const outside = step(update(active, ally.ref, setPosition([4, 1])), []);
    assert.equal(resolveSpeed(ally.ref.get(outside)), 140);
});
