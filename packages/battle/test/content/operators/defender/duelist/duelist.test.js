// Contract: [决战者](../../../../../../../docs/content/operators/defender/duelist/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as eunectes from "../../../../../dist/content/operators/defender/duelist/eunectes/unit.js";
import { resolve } from "../../../../../dist/content/operators/defender/duelist/eunectes/parameters.js";
import { tables } from "../../../../helpers/tables.js";
import { advanceTo, deployOperator, near } from "../../../../helpers/scenario.js";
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
    const boosted = update(initial, host, skills.setSpContribution("recoveryMultiplier", {
        id: "bonus", group: null, value: [modifier({ addition: 0.5 })],
    }));
    near(skills.resolveRecoveryMultiplier(boosted, host.get(boosted)), 0.7);
    let state = skills.recover(initial, host, "EXTERNAL", 1).state;
    assert.equal(host.get(state).skill.sp.value, initialSp + 1);
    state = advanceTo(state, state.tick + 150);
    assert.equal(host.get(state).skill.sp.value, initialSp + 2);
    const victim = enemy(state);
    state = blocking.acquire(victim.state, host, victim.ref);
    state = advanceTo(state, state.tick + 30);
    assert.equal(host.get(state).skill.sp.value, initialSp + 3);
});

test("HES-Y exchanges a small natural recovery rate for blocking attack and defense", () => {
    const parameters = resolve({
        elite: 2, level: 90, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10,
        module: { id: "uniequip_003_zumama", level: 1 },
    }, tables);
    const { state, ref: host } = deployOperator(eunectes, parameters, [2, 1]);
    near(skills.resolveRecoveryMultiplier(state, host.get(state)), 0.001);
    const victim = enemy(state);
    const blocked = blocking.acquire(victim.state, host, victim.ref);
    near(skills.resolveRecoveryMultiplier(blocked, host.get(blocked)), 1);
    for (const attribute of [resolveAttack, resolveDefense]) {
        near(attribute(blocked, host.get(blocked)), attribute(state, host.get(state)) * 1.15);
    }
});
