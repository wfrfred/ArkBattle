// Contract: [决战者](../../../../../docs/content/operators/defender/duelist/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { advanceTo } from "../../../../helpers/scenario.js";
import { enemy, setup, moduleX } from "./scenario.js";

test("Duelist recovers external and natural SP only while blocking", () => {
    const { state: initial, ref: host } = setup();
    const initialSp = host.get(initial).skill.sp.value;
    let state = advanceTo(initial, initial.tick + 30);
    assert.equal(host.get(state).skill.sp.value, initialSp);
    assert.equal(skills.recover(state, host, "EXTERNAL", 1).value.type, "REJECTED");

    const victim = enemy(state);
    state = blocking.acquire(victim.state, host, victim.ref);
    const recovered = skills.recover(state, host, "EXTERNAL", 1);
    assert.equal(host.get(recovered.state).skill.sp.value, initialSp + 1);
    state = advanceTo(recovered.state, recovered.state.tick + 30);
    assert.equal(host.get(state).skill.sp.value, initialSp + 2);
    state = blocking.release(state, blocking.relations(state, host));
    assert.equal(skills.recover(state, host, "EXTERNAL", 1).value.type, "REJECTED");
});

test("HES-X slows only natural SP recovery while unblocked", () => {
    const { state: initial, ref: host } = setup({ module: moduleX });
    const initialSp = host.get(initial).skill.sp.value;
    let state = skills.recover(initial, host, "EXTERNAL", 1).state;
    assert.equal(host.get(state).skill.sp.value, initialSp + 1);
    state = advanceTo(state, state.tick + 150);
    assert.equal(host.get(state).skill.sp.value, initialSp + 2);
    const victim = enemy(state);
    state = blocking.acquire(victim.state, host, victim.ref);
    state = advanceTo(state, state.tick + 30);
    assert.equal(host.get(state).skill.sp.value, initialSp + 3);
});
