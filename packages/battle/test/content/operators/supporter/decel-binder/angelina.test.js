// Contract: [Angelina](../../../../../../../docs/content/operators/supporter/decel-binder/angelina.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { advanceTo, advanceUntil, chargeAndRequest, deployOperator, near, target } from "../../../../helpers/scenario.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolve } from "../../../../../dist/content/operators/supporter/decel-binder/angelina/parameters.js";
import * as unit from "../../../../../dist/content/operators/supporter/decel-binder/angelina/unit.js";
import { attribute } from "../../../../helpers/attribute.js";
import { isForceDisarmed, isSluggish } from "../../../../../dist/core/effects/abnormal/index.js";
import { resolveAttackPeriod, resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { shiftable } from "../../../../../dist/core/unit/capability/shifting/index.js";

function deploy(skillIndex, module = null) {
    const parameters = resolve(
        { elite: 2, level: 90, potential: 1, trust: 100, skillIndex, skillLevel: 10, module },
        tables,
    );
    return { ...deployOperator(unit, parameters, [1, 1]), attributes: parameters.attributes };
}

test("Angelina's attack-recovery S1 suspends only the idle regeneration, keeping both speed fields", () => {
    const host = deploy(0, { id: "uniequip_003_aglina", level: 3 });
    const victim = target(host.state, [3, 1]);
    const charged = skills.modify(victim.state, host.ref, 9, false).state;
    const state = advanceUntil(charged, current => host.ref.get(current).skill.activation !== null, 30);
    const active = host.ref.get(state);
    near(resolveAttack(state, active), host.attributes.attack * 2.1);
    assert.equal(resolveSpeed(active), host.attributes.attackSpeed + 7 + 5);
    assert.equal(resolveRecoverySpeed(state, active), 0);
    const ended = skills.cancel(state, active.skill.activation.ref);
    near(resolveAttack(ended, host.ref.get(ended)), host.attributes.attack);
    assert.equal(resolveRecoverySpeed(ended, host.ref.get(ended)), 20);
});

test("Angelina S2 caps the next release by the attack period and scales only hits during activation", () => {
    const host = deploy(1, { id: "uniequip_002_aglina", level: 3 });
    const victim = target(host.state, [3, 1]);
    assert.ok(isForceDisarmed(victim.state, host.ref));
    let state = chargeAndRequest(victim.state, host.ref, 15);
    assert.equal(isForceDisarmed(state, host.ref), false);
    near(resolveAttack(state, host.ref.get(state)), host.attributes.attack);
    state = advanceTo(state, 28);
    assert.equal(victim.ref.get(state).vitality.health.hp, 10000);
    state = step(state, []);
    near(victim.ref.get(state).vitality.health.hp, 10000 - host.attributes.attack * 0.45);
    assert.ok(isSluggish(state, victim.ref));
    state = advanceTo(state, 37);
    const before = victim.ref.get(state).vitality.health.hp;
    state = skills.cancel(state, host.ref.get(state).skill.activation.ref);
    assert.ok(isForceDisarmed(state, host.ref));
    near(resolveAttackPeriod(host.ref.get(state)), resolveAttackPeriod(host.ref.get(host.state)));
    assert.equal(resolveRecoverySpeed(state, host.ref.get(state)), 35);
    state = step(state, []);
    near(before - victim.ref.get(state).vitality.health.hp, host.attributes.attack);
});

test("Angelina S3 lowers mass beyond the five-target attack area and releases it on cancellation", () => {
    const host = deploy(2);
    const far = target(host.state, [7, 1], {
        locomotion: {
            speed: attribute(1), halfBodyWidth: 0.1,
            steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
        },
        shiftable: {
            massLevel: attribute(4), restrictions: [],
            body: { mass: 1, frictionFactor: 0, shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
        },
    }, { locomotion: { mode: "WALK" } });
    let state = chargeAndRequest(far.state, host.ref, 25);
    assert.equal(shiftable.resolveMassLevel(state, far.ref.get(state)), 3);
    near(resolveAttack(state, host.ref.get(state)), host.attributes.attack * 2.5);
    const victims = [];
    for (let i = 0; i < 6; ++i) {
        const enemy = target(state, [4, 1]);
        victims.push(enemy.ref);
        state = enemy.state;
    }
    state = advanceTo(state, 35);
    assert.equal(victims.filter(ref => isSluggish(state, ref)).length, 5);
    state = skills.cancel(state, host.ref.get(state).skill.activation.ref);
    assert.equal(shiftable.resolveMassLevel(state, far.ref.get(state)), 4);
    assert.deepEqual(host.ref.get(state).range.tiles, host.ref.get(host.state).range.tiles);
    near(resolveAttack(state, host.ref.get(state)), host.attributes.attack);
    assert.ok(isForceDisarmed(state, host.ref));
});
