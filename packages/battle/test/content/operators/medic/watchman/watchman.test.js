// Contract: [Watchman](../../../../../../../docs/content/operators/medic/watchman/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { vitality } from "../../../../helpers/attribute.js";
import { advanceUntil, near, target } from "../../../../helpers/scenario.js";
import { hit, hp, medic } from "./scenario.js";

test("Watchman sends one tracking heal to the lowest-HP-ratio eligible ally", () => {
    const host = medic();
    const first = target(host.state, [3, 2], { side: { value: "ALLY" }, vitality: vitality(5000) });
    const second = target(first.state, [4, 2], { side: { value: "ALLY" }, vitality: vitality(10000) });
    let state = hit(hit(second.state, first.ref, 1000), second.ref, 3000);

    state = advanceUntil(state, current => current.events.some(e => e.type === "ACTION_RELEASED"), 100);
    assert.equal(projectiles.all(state).toArray().length, 1);
    assert.equal(hp(state, second.ref), 7000);
    state = advanceUntil(state, current => current.events.some(e => e.type === "HEAL"), 20);
    near(hp(state, second.ref), 7000 + host.parameters.attributes.attack);
    assert.equal(hp(state, first.ref), 4000);
});
