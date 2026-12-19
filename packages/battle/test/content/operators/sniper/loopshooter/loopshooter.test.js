// Contract: [Loopshooter branch](../../../../../../../docs/content/operators/sniper/loopshooter/brigid.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as action from "../../../../../dist/core/unit/capability/action/index.js";
import { projectileLaunched, projectileImpact } from "../../../../../dist/content/common/projectiles/event.js";
import { isContentEvent, step } from "../../../../../dist/core/battle/index.js";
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
    const launched = state.events.find(event => isContentEvent(event, projectileLaunched));
    assert.equal(launched.payload.projectile, firstRef);
    assert.equal(projectiles.resolveTarget(state, first), victim.ref);
    state = advanceUntil(state, current => current.events.some(event => event.type === "DAMAGE"), 20);
    const hits = current => current.events.filter(event => isContentEvent(event, projectileImpact));
    assert.deepEqual(hits(state).map(event => event.payload.target), [victim.ref]);
    assert.equal(projectiles.resolveTarget(state, firstRef.get(state)), source.ref);
    near(state.events.find(event => event.type === "DAMAGE").amount, source.parameters.attributes.attack * source.parameters.closeRange.scale);
    state = advanceUntil(state, current => !action.hasExecution(current, source.ref, null), 10);
    assert.ok(firstRef.get(state));
    while (firstRef.get(state) !== undefined) {
        state = step(state, []);
        assert.equal(source.ref.get(state).action.actions.get("normal-attack").execution, null);
        assert.ok(!state.events.some(event => event.type === "DAMAGE"));
        assert.equal(hits(state).length, 0);
    }

    state = advanceUntil(state, current => shot(current) !== undefined, 30);
    const second = projectiles.ref(shot(state));
    state = projectiles.remove(state, second, "ELIMINATED");
    assert.equal(second.get(state), undefined);
    assert.equal(hits(state).length, 0);
    assert.equal(state.events.find(event => event.type === "PROJECTILE_ENDED").projectile.ref, second);
    assert.equal(victim.ref.get(state).vitality.health.hp, 10000 - source.parameters.attributes.attack * source.parameters.closeRange.scale);
    state = advanceUntil(state, current => shot(current) !== undefined, 30);

    const third = projectiles.ref(shot(state));
    state = projectiles.remove(state, third, "EXPIRED");
    near(victim.ref.get(state).vitality.health.hp, 10000 - 2 * source.parameters.attributes.attack * source.parameters.closeRange.scale);
});
