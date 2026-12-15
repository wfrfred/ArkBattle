// Contract: [Suzuran](../../../../../../../docs/content/operators/supporter/decel-binder/suzuran.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { advanceTo, chargeAndRequest, deployOperator, near, target } from "../../../../helpers/scenario.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolve } from "../../../../../dist/content/operators/supporter/decel-binder/suzuran/parameters.js";
import * as unit from "../../../../../dist/content/operators/supporter/decel-binder/suzuran/unit.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { isSluggish } from "../../../../../dist/core/effects/abnormal/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { slow } from "../../../../../dist/content/operators/supporter/decel-binder/action.js";

function deploy(skillIndex, module = null) {
    const parameters = resolve(
        { elite: 2, level: 90, potential: 1, trust: 100, skillIndex, skillLevel: 10, module },
        tables,
    );
    return { ...deployOperator(unit, parameters, [1, 1]), attributes: parameters.attributes };
}

test("Suzuran's supporter aura and fixed-grid DEC-X add independently through automatic S1", () => {
    const host = deploy(0, { id: "uniequip_002_lisa", level: 3 });
    near(skills.resolveRecoverySpeed(host.state, host.ref.get(host.state)), 1.4);
    const enemy = target(host.state, [2, 1]);
    const state = step(skills.modify(enemy.state, host.ref, 20, false).state, []);
    const owner = host.ref.get(state);
    near(skills.resolveRecoverySpeed(state, owner), 1.6);
    near(resolveAttack(state, owner), host.attributes.attack * 1.89);
    assert.equal(resolveSpeed(owner), host.attributes.attackSpeed + 30);
});

test("Suzuran S2 locks three targets and its new sluggish does not amplify the triggering hit", () => {
    const host = deploy(1);
    let state = host.state;
    const victims = [];
    for (let i = 0; i < 4; ++i) {
        const enemy = target(state, [3, 1]);
        state = enemy.state;
        victims.push(enemy.ref);
    }
    state = advanceTo(skills.modify(state, host.ref, 80, false).state, 35);
    assert.equal(host.ref.get(state).skill.activation.duration.type, "INFINITE");
    const slowed = victims.filter(ref => isSluggish(state, ref));
    assert.equal(slowed.length, 3);
    for (const ref of slowed) near(ref.get(state).vitality.health.hp, 10000 - host.attributes.attack * 1.6);
});

test("Suzuran detects another source's sluggish and doubles both DEC-Y deltas only during S3", () => {
    const host = deploy(2, { id: "uniequip_003_lisa", level: 3 });
    const enemy = target(host.state, [3, 1]);
    let state = step(slow(enemy.state, null, enemy.ref, 60), []);
    near(resolveAttack(state, enemy.ref.get(state)), 9.2);
    state = chargeAndRequest(state, host.ref, 70);
    near(resolveAttack(state, enemy.ref.get(state)), 8.4);
    state = damage.deal(state, damage.createRequest({
        source: host.ref, target: enemy.ref, attackHit: null, applyWay: "RANGED",
        parameters: { type: "ARTS", attack: { power: 100 } },
    })).state;
    near(enemy.ref.get(state).vitality.health.hp, 10000 - 144);
    state = skills.cancel(state, host.ref.get(state).skill.activation.ref);
    near(resolveAttack(state, enemy.ref.get(state)), 9.2);
});

test("Suzuran S3 applies sustained sluggish immediately but waits a second for the first regeneration sample", () => {
    const host = deploy(2);
    const enemy = target(host.state, [3, 1]);
    let state = chargeAndRequest(enemy.state, host.ref, 70);
    assert.ok(isSluggish(state, enemy.ref));
    state = advanceTo(state, 29);
    assert.equal(resolveRecoverySpeed(state, host.ref.get(state)), 0);
    state = step(state, []);
    near(resolveRecoverySpeed(state, host.ref.get(state)), host.attributes.attack * 0.2);
    state = skills.cancel(state, host.ref.get(state).skill.activation.ref);
    assert.equal(isSluggish(state, enemy.ref), false);
    assert.equal(resolveRecoverySpeed(state, host.ref.get(state)), 0);
});
