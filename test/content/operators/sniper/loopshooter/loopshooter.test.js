// Contract: [Loopshooter branch](../../../../../docs/content/operators/sniper/loopshooter/brigid.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as action from "../../../../../dist/core/unit/capability/action/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { advanceUntil, near, target } from "../../../../helpers/scenario.js";
import { brigid, shot } from "./scenario.js";

test("Return gate outlives the attack and releases the exact terminated flight; LPS-X samples the nearby opponent", () => {
    const source = brigid({
        module: { id: "uniequip_002_brigid", level: 1 },
        skillIndex: 1,
    });
    const victim = target(source.state, [2.55, 1]);
    let state = update(victim.state, source.ref, action.setSpeedRange({ min: 500, max: 500 }));
    state = advanceUntil(state, current => shot(current) !== undefined, 30);
    const first = shot(state);
    const firstRef = projectiles.ref(first);
    state = advanceUntil(state, current => current.events.some(event => event.type === "DAMAGE"), 20);
    near(state.events.find(event => event.type === "DAMAGE").amount, source.parameters.attributes.attack * source.parameters.closeRange.scale);
    state = advanceUntil(state, current => !action.hasExecution(current, source.ref, null), 10);
    assert.ok(firstRef.get(state));
    assert.equal(source.ref.get(state).action.actions.get("normal-attack").execution, null);
    while (firstRef.get(state) !== undefined) {
        state = step(state, []);
        assert.equal(source.ref.get(state).action.actions.get("normal-attack").execution, null);
        assert.ok(!state.events.some(event => event.type === "DAMAGE"));
    }

    state = advanceUntil(state, current => shot(current) !== undefined, 30);
    const second = projectiles.ref(shot(state));
    state = projectiles.remove(state, second, "ELIMINATED");
    assert.equal(second.get(state), undefined);
    assert.equal(victim.ref.get(state).vitality.health.hp, 10000 - source.parameters.attributes.attack * source.parameters.closeRange.scale);
    state = advanceUntil(state, current => shot(current) !== undefined, 30);
    assert.notEqual(projectiles.ref(shot(state)), second);
    assert.notEqual(projectiles.ref(shot(state)), firstRef);

    const third = projectiles.ref(shot(state));
    state = projectiles.remove(state, third, "EXPIRED");
    near(victim.ref.get(state).vitality.health.hp, 10000 - 2 * source.parameters.attributes.attack * source.parameters.closeRange.scale);
    state = projectiles.remove(state, third, "EXPIRED");
    near(victim.ref.get(state).vitality.health.hp, 10000 - 2 * source.parameters.attributes.attack * source.parameters.closeRange.scale);
});
