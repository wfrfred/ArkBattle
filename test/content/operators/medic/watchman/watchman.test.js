// Contract: [Watchman](../../../../../docs/content/operators/medic/watchman/taraxacum.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { advanceUntil, near } from "../../../../helpers/scenario.js";
import { ally, hit, hp, medic } from "./scenario.js";

test("Watchman sends one tracking heal to the lowest-HP-ratio eligible ally", () => {
    const host = medic();
    const first = ally(host.state, [3, 2], host.ref.get(host.state).definition);
    const second = ally(first.state, [4, 2], host.ref.get(first.state).definition);
    let state = hit(hit(second.state, first.ref, 2000), second.ref, 3000);

    state = advanceUntil(state, current => projectiles.all(current).some(p => p.definition.id === "projectile_chr_taraxa_a"), 100);
    const shot = projectiles.all(state).find(p => p.definition.id === "projectile_chr_taraxa_a");
    assert.equal(shot.state.target, second.ref);
    assert.equal(hp(state, second.ref), 7000);
    state = advanceUntil(state, current => current.events.some(e => e.type === "HEAL"), 20);
    near(hp(state, second.ref), 7000 + host.parameters.attributes.attack);
    assert.equal(hp(state, first.ref), 8000);
});
