// Contract: [决战者 / 极光](../../../../../docs/content/operators/defender/duelist/aurora.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { advanceTo, near } from "../../../../helpers/scenario.js";
import { enemy, setup, moduleX } from "./scenario.js";

test("Duelist stops ordinary SP recovery without blocking; blocking removes only its own restriction", () => {
    const { state: initial, ref: host } = setup();
    let state = advanceTo(initial, initial.tick + 30);
    assert.equal(host.get(state).skill.sp.value, 10);
    assert.equal(skills.recover(state, host, "EXTERNAL", 1).value.type, "REJECTED");

    const victim = enemy(state);
    state = blocking.acquire(victim.state, host, victim.ref);
    const recovered = skills.recover(state, host, "EXTERNAL", 1);
    assert.equal(recovered.value.type, "APPLIED");
    state = advanceTo(recovered.state, recovered.state.tick + 30);
    assert.equal(host.get(state).skill.sp.value, 12);
    state = blocking.release(state, blocking.relations(state, host));
    assert.equal(skills.recover(state, host, "EXTERNAL", 1).value.type, "REJECTED");
});

test("HES-X slows natural recovery only and preserves independent recovery restrictions", () => {
    const { state: initial, ref: host } = setup({ module: moduleX });
    near(skills.resolveRecoveryMultiplier(initial, host.get(initial)), 0.2);
    let state = skills.recover(initial, host, "EXTERNAL", 1).state;
    assert.equal(host.get(state).skill.sp.value, 11);
    state = advanceTo(state, state.tick + 150);
    assert.equal(host.get(state).skill.sp.value, 12);
    const victim = enemy(state);
    state = blocking.acquire(victim.state, host, victim.ref);
    near(skills.resolveRecoveryMultiplier(state, host.get(state)), 1);

    state = update(state, host, skills.setRestriction("recoveryRestrictions", {
        id: "independent", group: null, value: { allows: () => false },
    }));
    assert.equal(skills.recover(state, host, "EXTERNAL", 1).value.type, "REJECTED");
    state = advanceTo(state, state.tick + 30);
    assert.equal(host.get(state).skill.sp.value, 12);
});
