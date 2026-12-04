// Contract: [effect](../../../docs/architecture/effect.md#10-标准效果库与候选范围).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../../helpers/battle.js";
import { attribute, vitality, elemental } from "../../helpers/attribute.js";
import { effectInitial } from "../../helpers/effect.js";
import { parameters } from "../../helpers/vitality.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as units from "../../../dist/core/unit/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import * as blocking from "../../../dist/core/battle/blocking/index.js";
import { blocker, blockable } from "../../../dist/core/unit/capability/blocking/index.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../dist/core/unit/capability/skill/index.js";
import * as sp from "../../../dist/core/unit/capability/skill/sp.js";
import * as facing from "../../../dist/core/unit/capability/facing/index.js";
import * as locomotion from "../../../dist/core/unit/capability/locomotion/index.js";
import * as targetable from "../../../dist/core/unit/capability/targetable/capability.js";
import * as hpDamage from "../../../dist/core/battle/resource/hp/damage/index.js";
import * as hpHealing from "../../../dist/core/battle/resource/hp/healing/index.js";
import * as epDamage from "../../../dist/core/battle/resource/ep/damage/index.js";
import { enemyBursts } from "../../../dist/core/effects/elemental/index.js";
import {
    sleep, isSleeping, sleepRestriction, sleepTargetRestriction,
    sleepHpDamageRestriction, sleepEpDamageRestriction,
} from "../../../dist/core/effects/sleep.js";
import { invincible, isInvincible } from "../../../dist/core/effects/protection.js";
import { stun, disarm, ATTACK_BEHAVIOR } from "../../../dist/core/effects/control.js";

function fixture(ignoreRestrictions = [], asBlocker = false, tags = [], actionOverrides = [{}]) {
    const action = {
        id: "held", tags, applyWay: "NONE", period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: state => state,
    };
    const actionDefinitions = actionOverrides.map(overrides => ({ ...action, ...overrides }));
    const skill = {
        id: "skill", initialize: state => ({ state, value: {} }),
        sp: { initial: 10, capacity: 12, recovery: { type: "TIME" }, recoverySpeed: attribute(1), recoveryMultiplier: attribute(1) },
        activation: { trigger: "MANUAL", ignoreRestrictions, requirement: 10, cost: 10, initialize: () => ({ state: {}, duration: { type: "INFINITE" } }) },
    };
    const definition = {
        id: "actor", hooks: Hooks.empty(),
        vitality: vitality(1000),
        elemental: elemental(enemyBursts),
        targetable: { category: "DEFAULT", taunt: attribute(0), restrictions: [] },
        layer: { type: "GROUND" },
    };
    const state = battle([["ENEMY", 1], ["ALLY", 1.5], ["ENEMY", 0.5]].map(([side, x], index) => ({
        hooks: Hooks.empty(), position: [x, 1],
        initial: index === 0 ? { facing: { direction: "RIGHT" }, locomotion: { mode: "WALK" } } : {},
        definition: {
            ...definition,
            ...(index === 2 ? {} : ((index === 0) === asBlocker
                ? { blocker: { calculateOffset: blocking.calculateOffset, capacity: 1, rule: { ...blocker.ground, radius: 2 }, restrictions: [] } }
                : { blockable: { volume: 1, restrictions: [] } })),
            classification: { side, type: "DEVICE", filterTags: [], groupTags: [] },
            ...(index === 0 ? {
                action: { speed: attribute(100, 20), interval: attribute(10), definitions: actionDefinitions },
                skill: { definition: skill },
                locomotion: { halfBodyWidth: 0, speed: attribute(1), steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 } },
                facing: { restrictions: [] },
            } : {}),
        },
    })));
    return { state, host: units.ref(get(state, 0)), other: units.ref(get(state, 1)), sameSide: units.ref(get(state, 2)), action: actionDefinitions[0], actionDefinitions };
}

function timed(ticks) {
    return { ...effectInitial, expiration: { type: "DURATION", duration: ticks, remaining: ticks, rate: [] } };
}

function actionRef(state, host, definition) {
    return actions.ref(host.get(state).action.actions.get(definition));
}

function moving(state, host) {
    const self = host.get(state);
    const goal = [self.position[0] + 0.05, self.position[1]];
    const moved = locomotion.advance(units.update(state, host, locomotion.setTarget({ nextPoint: goal, goal })), host);
    return host.get(moved).position[0] > self.position[0];
}

function hit(state, host, nature = "DAMAGE", ignore) {
    const request = {
        source: null, killer: null, target: host, attackType: "NORMAL", applyWay: "NONE", nature,
        hitRecovery: true, parameters: parameters(100, "TRUE"),
    };
    return hpDamage.applyDamage(request, hpDamage.calculateDamage(state, request, null), {
        exclude: [], forbidden: new Set(), ignore,
    });
}

function injury(state, host, nature = "DAMAGE", ignore) {
    const request = {
        source: null, target: host, attackType: "NORMAL", applyWay: "NONE", nature,
        parameters: { type: "EROSION", power: 100 },
    };
    return epDamage.applyDamage(request, epDamage.calculateDamage(state, request, null), {
        exclude: [], forbidden: new Set(), ignore,
    });
}

function targetAllowed(state, source, target, ignore) {
    return targetable.allowsRestrictions(state, source.get(state), ignore)(target.get(state));
}

for (const asBlocker of [false, true]) {
    test(`sleep interrupts ordinary action, releases ${asBlocker ? "blocker" : "blockable"} relation and prohibits subsequent autonomous actions`, () => {
        const { state, host, other, sameSide, action } = fixture([], asBlocker);
        const owner = asBlocker ? host : other;
        const target = asBlocker ? other : host;
        let work = blocking.acquire(state, owner, target);
        assert.equal(blocking.blockerOf(work, target), owner);
        const started = actions.start(work, actionRef(work, host, action));
        const first = effects.install(started.state, host, sleep, timed(1));
        const second = effects.install(first.state, host, sleep, timed(3));
        work = second.state;
        assert.equal(started.value.get(work), undefined);
        assert.equal(isSleeping(work, host), true);
        assert.equal(blocking.blockerOf(work, target), undefined);
        assert.equal(blocking.acquire(work, owner, target), work);
        assert.equal(actions.start(work, actionRef(work, host, action)).value, null);
        assert.equal(skills.activate(work, skills.ref(host.get(work).skill), null).value, null);
        assert.equal(host.get(facing.turn(work, host, "LEFT")).facing.direction, "RIGHT");
        assert.equal(host.get(facing.turn(work, host, "LEFT", "FORCED")).facing.direction, "LEFT");
        assert.equal(moving(work, host), false);
        assert.deepEqual(sp.modify(work, host, 1, false).value, { type: "APPLIED", amount: 1 });
        assert.equal(targetAllowed(work, other, host), false);
        assert.equal(targetAllowed(work, sameSide, host), true);

        work = effects.advance({ ...work, tick: work.tick + 1 });
        assert.equal(first.value.get(work), undefined);
        assert.equal(isSleeping(work, host), true);
        assert.equal(moving(work, host), false);
        assert.equal(targetAllowed(work, other, host), false);

        work = effects.setEnabled(work, second.value, false);
        assert.equal(isSleeping(work, host), false);
        assert.equal(moving(work, host), true);
        assert.equal(targetAllowed(work, other, host), true);
        assert.notEqual(actions.start(work, actionRef(work, host, action)).value, null);
        assert.notEqual(skills.activate(work, skills.ref(host.get(work).skill), null).value, null);
        assert.equal(host.get(facing.turn(work, host, "LEFT")).facing.direction, "LEFT");
        assert.equal(blocking.blockerOf(blocking.acquire(work, owner, target), target), owner);
        work = effects.setEnabled(work, second.value, true);
        assert.equal(isSleeping(work, host), true);
        work = effects.remove(work, second.value);
        assert.equal(isSleeping(work, host), false);
        assert.equal(moving(work, host), true);
    });
}

test("sleep denies HP and EP damage, not raw HP loss or healing, with independently ignorable restriction identities", () => {
    const { state, host, other } = fixture();
    const sleeper = effects.install(state, host, sleep, effectInitial);
    let work = sleeper.state;
    for (const nature of ["DAMAGE", "ENVIRONMENT"]) {
        assert.equal(hit(work, host, nature).value.type, "REJECTED");
        assert.equal(injury(work, host, nature).value.type, "REJECTED");
        assert.equal(hit(work, host, nature, r => r === sleepHpDamageRestriction).value.type, "APPLIED");
        assert.equal(injury(work, host, nature, r => r === sleepEpDamageRestriction).value.type, "APPLIED");
    }
    assert.equal(targetAllowed(work, other, host, r => r === sleepTargetRestriction), true);
    assert.equal(targetAllowed(work, other, host), false);
    assert.equal(isSleeping(work, host), true);
    const loss = hit(work, host, "LOSS");
    assert.equal(loss.value.application.hpLoss, 100);
    const healing = { source: null, target: host, parameters: { power: 100, multiplier: 1 } };
    const healed = hpHealing.applyHealing(healing, hpHealing.calculateHealing(loss.state, healing, null), null);
    assert.equal(host.get(healed.state).vitality.health.hp, 1000);

    const protection = effects.install(work, host, invincible, effectInitial);
    work = protection.state;
    assert.equal(targetAllowed(work, other, host, r => r === sleepTargetRestriction), false);
    assert.equal(hit(work, host, "DAMAGE", r => r === sleepHpDamageRestriction).value.type, "REJECTED");
    assert.equal(injury(work, host, "DAMAGE", r => r === sleepEpDamageRestriction).value.type, "REJECTED");
    work = effects.remove(work, protection.value);
    assert.equal(hit(work, host, "DAMAGE", r => r === sleepHpDamageRestriction).value.type, "APPLIED");
    work = effects.remove(work, sleeper.value);
    assert.equal(hit(work, host).value.type, "APPLIED");
    assert.equal(injury(work, host).value.type, "APPLIED");
});

test("sleep activation exception does not bypass a separate stun or remove sleep itself", () => {
    const { state, host, other, action } = fixture([sleepRestriction]);
    const sleeper = effects.install(state, host, sleep, effectInitial);
    const work = sleeper.state;
    assert.notEqual(skills.activate(work, skills.ref(host.get(work).skill), null).value, null);
    assert.equal(actions.start(work, actionRef(work, host, action)).value, null);
    assert.equal(targetAllowed(work, other, host), false);
    assert.equal(moving(work, host), false);
    const stunned = effects.install(work, host, stun, effectInitial).state;
    assert.equal(skills.activate(stunned, skills.ref(host.get(stunned).skill), null).value, null);
    assert.equal(isSleeping(stunned, host), true);
});

test("sleep grants effective invincibility by standard definition identity rather than name or restriction", () => {
    const { state, host } = fixture();
    const impostor = { id: sleep.id, group: null, initialize: () => ({}) };
    let work = effects.install(state, host, impostor, effectInitial).state;
    work = units.update(work, host, targetable.setRestriction({ id: "arbitrary", group: null, value: sleepTargetRestriction }));
    assert.equal(isSleeping(work, host), false);
    assert.equal(isInvincible(work, host), false);

    const sleeper = effects.install(work, host, sleep, effectInitial);
    assert.equal(isSleeping(sleeper.state, host), true);
    assert.equal(isInvincible(sleeper.state, host), true);
    work = effects.setEnabled(sleeper.state, sleeper.value, false);
    assert.equal(isInvincible(work, host), false);
    work = effects.setEnabled(work, sleeper.value, true);
    assert.equal(isInvincible(work, host), true);
    work = effects.remove(work, sleeper.value);
    assert.equal(isInvincible(work, host), false);
});

test("sleep and standalone invincibility independently suppress disarm without stopping its lifetime", () => {
    const { state, host, action } = fixture([], false, [ATTACK_BEHAVIOR]);
    const reference = actionRef(state, host, action);
    const disarmed = effects.install(state, host, disarm, timed(5));
    assert.equal(disarmed.value.get(disarmed.state).lifecycle, "ACTIVE");
    assert.equal(actions.start(disarmed.state, reference).value, null);

    const first = effects.install(disarmed.state, host, sleep, timed(1));
    assert.equal(disarmed.value.get(first.state).lifecycle, "INACTIVE");
    const second = effects.install(first.state, host, sleep, effectInitial);
    const standalone = effects.install(second.state, host, invincible, effectInitial);
    const shortDisarm = effects.install(standalone.state, host, disarm, timed(1));
    assert.equal(shortDisarm.value.get(shortDisarm.state).lifecycle, "INACTIVE");
    let work = effects.advance({ ...shortDisarm.state, tick: 1 });
    assert.equal(first.value.get(work), undefined);
    assert.equal(shortDisarm.value.get(work), undefined);
    assert.equal(disarmed.value.get(work).expiration.remaining, 4);

    work = effects.remove(work, standalone.value);
    assert.equal(isInvincible(work, host), true);
    assert.equal(disarmed.value.get(work).lifecycle, "INACTIVE");
    assert.equal(actions.start(work, reference).value, null);
    const renewed = effects.install(work, host, invincible, effectInitial);
    work = effects.remove(renewed.state, second.value);
    assert.equal(isSleeping(work, host), false);
    assert.equal(isInvincible(work, host), true);
    assert.equal(disarmed.value.get(work).lifecycle, "INACTIVE");
    const started = actions.start(work, reference);
    assert.notEqual(started.value, null);
    work = effects.remove(started.state, renewed.value);
    assert.equal(isInvincible(work, host), false);
    assert.equal(disarmed.value.get(work).lifecycle, "ACTIVE");
    assert.equal(started.value.get(work), undefined);
    assert.equal(actions.start(work, reference).value, null);
    const lastSleep = effects.install(work, host, sleep, timed(1));
    assert.equal(disarmed.value.get(lastSleep.state).lifecycle, "INACTIVE");
    work = effects.advance({ ...lastSleep.state, tick: 2 });
    assert.equal(lastSleep.value.get(work), undefined);
    assert.equal(isInvincible(work, host), false);
    assert.equal(disarmed.value.get(work).lifecycle, "ACTIVE");
    assert.equal(disarmed.value.get(work).expiration.remaining, 3);
    assert.equal(actions.start(work, reference).value, null);
    for (let tick = 3; tick <= 5; tick++) work = effects.advance({ ...work, tick });
    assert.equal(disarmed.value.get(work), undefined);
    assert.notEqual(actions.start(work, reference).value, null);
});

test("a block release callback can end sleep before the action interruption step", () => {
    const { state, host, other, action } = fixture();
    const disarmed = effects.install(state, host, disarm, effectInitial);
    const started = actions.start(disarmed.state, actionRef(disarmed.state, host, action));
    let work = blocking.acquire(started.state, other, host);
    work = units.update(work, host, units.setHook(blockable.released, {
        id: "remove-sleep",
        priority: 0,
        invoke(current) {
            assert.equal(isInvincible(current, host), true);
            const sleeper = effects.forHost(current, host).find(effect => effect.definition === sleep);
            assert.ok(sleeper);
            return { state: effects.remove(current, effects.ref(sleeper)), value: undefined };
        },
    }));
    const ended = effects.install(work, host, sleep, effectInitial);
    assert.equal(ended.value.get(ended.state), undefined);
    assert.equal(isSleeping(ended.state, host), false);
    assert.equal(isInvincible(ended.state, host), false);
    assert.equal(disarmed.value.get(ended.state).lifecycle, "ACTIVE");
    assert.equal(started.value.get(ended.state).lifecycle, "ACTIVE");
    assert.equal(blocking.blockerOf(ended.state, host), undefined);
});

test("interrupting one execution may end the effective sleep and preserve later executions", () => {
    const { state, host, actionDefinitions } = fixture([], false, [], [{
        id: "first",
        onEnd(current, owner, _execution, _action, result) {
            assert.deepEqual(result, { type: "CANCELLED", reason: "INTERRUPTED" });
            assert.equal(isInvincible(current, owner), true);
            const active = effects.forHost(current, owner).find(effect => effect.definition === sleep);
            return effects.setEnabled(current, effects.ref(active), false);
        },
    }, { id: "second" }]);
    const disarmed = effects.install(state, host, disarm, effectInitial);
    const first = actions.start(disarmed.state, actionRef(disarmed.state, host, actionDefinitions[0]));
    const second = actions.start(first.state, actionRef(first.state, host, actionDefinitions[1]));
    const sleeper = effects.install(second.state, host, sleep, effectInitial);
    assert.equal(sleeper.value.get(sleeper.state).lifecycle, "INACTIVE");
    assert.equal(isInvincible(sleeper.state, host), false);
    assert.equal(disarmed.value.get(sleeper.state).lifecycle, "ACTIVE");
    assert.equal(first.value.get(sleeper.state), undefined);
    assert.equal(second.value.get(sleeper.state).lifecycle, "ACTIVE");
});
