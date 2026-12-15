// Contract: [Supportive Ranger](../../../../../../../docs/content/operators/supporter/supportive-ranger/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceTo, target } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { setup } from "./scenario.js";

test("A ranger locks one aerial target and skips the opening on the next round", () => {
    const host = setup(0, { elite: 0, level: 50, skillLevel: 4 });
    const air = target(host.state, [4, 1], {
        layer: { type: "AIR" },
        vitality: vitality(10000, { defense: attribute(20) }),
    });
    const ground = target(air.state, [3, 1]);
    let state = advanceTo(ground.state, 6);
    assert.equal(projectiles.all(state).toArray().length, 0);
    state = advanceTo(state, 7);
    assert.equal(projectiles.all(state).toArray().length, 1);
    state = advanceTo(state, 65);
    assert.equal(air.ref.get(state).vitality.health.hp, 10000 - host.power + 20);
    assert.equal(ground.ref.get(state).vitality.health.hp, 10000);
    assert.equal(projectiles.all(state).toArray().length, 1);
});
