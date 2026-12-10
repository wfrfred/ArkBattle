// Contract: [极光](../../../../../docs/content/operators/defender/duelist/aurora.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { canStart, ref as actionRef } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { forHost, install, removeEnableRestriction, setEnableRestriction } from "../../../../../dist/core/effect/index.js";
import { coldForEnemy, disarm, frozenForEnemy, resolveResistance, stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { hasEffectiveEffect } from "../../../../../dist/core/effects/abnormal/rules.js";
import { healFree } from "../../../../../dist/core/effects/protection/index.js";
import { advanceTo, advanceUntil, chargeAndRequest, near } from "../../../../helpers/scenario.js";
import { damage, parameters as damageParameters } from "../../../../helpers/vitality.js";
import { enemy, setup, moduleX } from "./scenario.js";

test("T1 stops attacks at inclusive half SP while continuing blocking and non-healing regeneration", () => {
    const { state: initial, ref: host, parameters } = setup();
    const victim = enemy(initial);
    let state = blocking.acquire(victim.state, host, victim.ref);
    assert.equal(host.get(state).skill.sp.value, parameters.skill.cost / 2);
    assert.ok(hasEffectiveEffect(state, host, disarm));
    const normal = actionRef(host.get(state).action.actions.get("normal-attack"));
    assert.equal(canStart(state, normal), false);
    assert.equal(blocking.blocked(state, host).length, 1);

    state = install(state, host, healFree, {
        source: null, scopes: [], resistable: false, durable: false, expiration: { type: "INFINITE" }, enabled: true,
    }).state;
    state = damage(state, { source: null, target: host, parameters: damageParameters(1000, "TRUE") }).state;
    const injuredHp = host.get(state).vitality.health.hp;
    const recovery = parameters.attributes.maxHp * parameters.talent.recoveryRatio;
    state = advanceTo(state, state.tick + 1);
    near(host.get(state).vitality.health.hp - injuredHp, recovery / 30);

    state = setEnableRestriction(state, host, {
        id: "independent-disarm-suppression", group: null,
        value: { allows: (_battle, { self }) => self.definition !== disarm },
    });
    assert.equal(hasEffectiveEffect(state, host, disarm), false);
    near(resolveRecoverySpeed(state, host.get(state)), recovery);

    state = removeEnableRestriction(state, host, "independent-disarm-suppression");
    assert.ok(hasEffectiveEffect(state, host, disarm));
    state = skills.recover(state, host, "EXTERNAL", 1).state;
    assert.equal(hasEffectiveEffect(state, host, disarm), false);
    near(resolveRecoverySpeed(state, host.get(state)), 0);
    assert.equal(canStart(state, normal), true);
});

test("S1 ends its own resistance before the full resistable recovery stun", () => {
    const { state: initial, ref: host, parameters } = setup({ module: moduleX });
    let state = chargeAndRequest(initial, host, 100);
    state = advanceUntil(state, current => host.get(current).skill.activation !== null, 16);
    assert.equal(resolveResistance(state, host, stun).ordinary, parameters.skill.resistanceRatio);
    const endTick = host.get(state).skill.activation.duration.endsAtTick;
    state = advanceUntil(state, current => host.get(current).skill.activation === null, endTick - state.tick + 1);
    assert.equal(resolveResistance(state, host, stun).ordinary, null);
    assert.ok(hasEffectiveEffect(state, host, stun));
    const stunTick = state.tick;
    state = advanceTo(state, stunTick + parameters.skill.stunTicks - 1);
    assert.ok(hasEffectiveEffect(state, host, stun));
    state = advanceTo(state, stunTick + parameters.skill.stunTicks + 1);
    assert.equal(hasEffectiveEffect(state, host, stun), false);
});

test("S2 damages before its cold output freezes the second hit, then multiplies the next strike without reapplying cold", () => {
    const { state: initial, ref: host, parameters } = setup({ skillIndex: 1, module: moduleX });
    const victim = enemy(initial);
    let state = chargeAndRequest(victim.state, host, 100);
    state = advanceUntil(state, current => host.get(current).skill.activation !== null, 21);
    assert.equal(host.get(state).skill.activation.duration.remaining, 9);
    const hits = current => current.events.filter(event => event.type === "DAMAGE" && event.targetUnitId === victim.ref.id);
    const power = parameters.attributes.attack * (1 + parameters.skill.attack);
    state = advanceUntil(state, current => hits(current).length === 1, 12);
    near(hits(state)[0].amount, power);
    assert.equal(hasEffectiveEffect(state, victim.ref, frozenForEnemy), false);
    state = advanceUntil(state, current => hits(current).length === 1, 65);
    near(hits(state)[0].amount, power);
    assert.equal(hasEffectiveEffect(state, victim.ref, frozenForEnemy), true);
    state = advanceUntil(state, current => hits(current).length === 1, 65);
    near(hits(state)[0].amount, power * parameters.skill.frozenScale);
    assert.equal(forHost(state, victim.ref).filter(effect => effect.definition === coldForEnemy).toArray().length, 1);
    assert.equal(host.get(state).skill.activation.duration.remaining, 6);
    state = skills.operate(state, skills.ref(host.get(state).skill.activation), "STOP").state;
    assert.equal(host.get(state).skill.activation, null);
});
