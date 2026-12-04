// Contract: [effect](../../../docs/architecture/effect.md#10-标准效果库与候选范围).
import assert from "node:assert/strict";
import { test } from "node:test";
import { attribute } from "../../helpers/attribute.js";
import { battle, get } from "../../helpers/battle.js";
import { effectInitial } from "../../helpers/effect.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as units from "../../../dist/core/unit/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import * as blocking from "../../../dist/core/battle/blocking/index.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import * as facing from "../../../dist/core/unit/capability/facing/index.js";
import * as locomotion from "../../../dist/core/unit/capability/locomotion/index.js";
import * as skills from "../../../dist/core/unit/capability/skill/index.js";
import { blocker, blockable } from "../../../dist/core/unit/capability/blocking/index.js";
import { pull, shiftable, unbalance } from "../../../dist/core/unit/capability/shifting/index.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import { applyLevitate, levitate } from "../../../dist/core/effects/levitate.js";
import { stun } from "../../../dist/core/effects/control.js";
import { levitateImmunity } from "../../../dist/core/effects/immunity.js";

function setup({ mass = 3, type = "GROUND", onEnd = state => state, twoActions = false } = {}) {
    const action = {
        id: "held", tags: [], applyWay: "NONE", period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: state => state,
        onEnd,
    };
    const skill = {
        id: "skill", initialize: state => ({ state, value: {} }),
        sp: { initial: 10, capacity: 10, recovery: { type: "TIME" }, recoverySpeed: attribute(1), recoveryMultiplier: attribute(1) },
        activation: { trigger: "MANUAL", ignoreRestrictions: [], requirement: 10, cost: 10, initialize: () => ({ state: {}, duration: { type: "INFINITE" } }) },
    };
    const other = { ...action, id: "other", onEnd: state => state };
    const definition = {
        id: "lifted-unit",
        hooks: Hooks.empty(),
        layer: { type },
        blockable: { volume: 1, restrictions: [] },
        action: { speed: attribute(100, 20), interval: attribute(10), definitions: twoActions ? [action, other] : [action] },
        skill: { definition: skill },
        facing: { restrictions: [] },
        locomotion: {
            halfBodyWidth: 0.1, speed: attribute(1),
            steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
        },
        shiftable: {
            massLevel: attribute(mass), restrictions: [],
            body: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 }, mass: 1, frictionFactor: 1 },
        },
    };
    const state = battle([
        { definition, hooks: Hooks.empty(), position: [2, 1], initial: { locomotion: { mode: "WALK" }, facing: { direction: "RIGHT" } } },
        {
            definition: {
                id: "ground-blocker", hooks: Hooks.empty(), shifter: { baseForceLevel: attribute(3) },
                blocker: { calculateOffset: blocking.calculateOffset, capacity: 1, rule: { ...blocker.ground, radius: 2 }, restrictions: [] },
            },
            hooks: Hooks.empty(), position: [1.5, 1], initial: {},
        },
        {
            definition: {
                id: "air-blocker", hooks: Hooks.empty(),
                blocker: { calculateOffset: blocking.calculateOffset, capacity: 1, rule: { ...blocker.air, radius: 2 }, restrictions: [] },
            },
            hooks: Hooks.empty(), position: [2.5, 1], initial: {},
        },
    ]);
    return { state, host: units.ref(get(state, 0)), ground: units.ref(get(state, 1)), air: units.ref(get(state, 2)), action, other };
}

function active(state, host) {
    return effects.forHost(state, host).find(effect => effect.definition === levitate);
}

function advance(state, ticks) {
    for (let i = 0; i < ticks; i++) state = effects.advance({ ...state, tick: state.tick + 1 });
    return state;
}

test("levitate changes the targeting layer without changing locomotion mode; interrupts control and prevents all blocking", () => {
    let ended = 0;
    const setupResult = setup({ onEnd: state => { ended++; return state; } });
    let { state } = setupResult;
    const { host, ground, air, action } = setupResult;
    state = units.update(state, host, locomotion.setTarget({ nextPoint: [5, 1], goal: [5, 1] }));
    state = blocking.acquire(state, ground, host);
    assert.equal(blocking.blockerOf(state, host), ground);
    assert.notEqual(host.get(state).blockable.offset, null);
    const actionRef = actions.ref(host.get(state).action.actions.get(action));
    const started = actions.start(state, actionRef);
    assert.ok(started.value);
    state = applyLevitate(started.state, host, ground, 4);
    assert.equal(ended, 1);
    assert.equal(started.value.get(state), undefined);
    assert.equal(host.get(state).layer.type, "AIR");
    assert.equal(host.get(state).locomotion.mode, "WALK");
    assert.equal(host.get(state).blockable.offset, null);
    assert.equal(blocking.blockerOf(state, host), undefined);
    assert.equal(blocking.search(state, air), state);
    assert.equal(blocking.search(state, ground), state);
    assert.equal(actions.start(state, actionRef).value, null);
    assert.equal(skills.activate(state, skills.ref(host.get(state).skill), null).value, null);
    assert.equal(facing.turn(state, host, "LEFT"), state);
    assert.equal(locomotion.advance(state, host), state);

    state = advance(state, 4);
    assert.equal(active(state, host), undefined);
    assert.equal(host.get(state).layer.type, "GROUND");
    assert.equal(host.get(state).locomotion.mode, "WALK");
    assert.equal(host.get(facing.turn(state, host, "LEFT")).facing.direction, "LEFT");
    assert.notEqual(locomotion.advance(state, host), state);
    assert.ok(actions.start(state, actionRef).value);
    assert.ok(skills.activate(state, skills.ref(host.get(state).skill), null).value);
    assert.equal(blocking.blockerOf(blocking.search(state, ground), host), ground);
});

test("levitate samples current rounded weight once, halves only above three and rejects repeated applications", () => {
    const light = setup();
    const lifted = applyLevitate(light.state, light.host, light.ground, 5);
    assert.equal(active(lifted, light.host).expiration.remaining, 5);
    const next = advance(lifted, 1);
    assert.equal(applyLevitate(next, light.host, light.air, 100), next);
    assert.equal(active(next, light.host).expiration.remaining, 4);

    const heavy = setup();
    let state = units.update(heavy.state, heavy.host, shiftable.setMassLevelContribution({
        id: "added-weight", group: null, value: [modifier({ addition: 1 })],
    }));
    state = applyLevitate(state, heavy.host, heavy.ground, 5);
    assert.equal(active(state, heavy.host).expiration.remaining, 2.5);
    state = units.update(state, heavy.host, shiftable.removeMassLevelContribution("added-weight"));
    state = advance(state, 2);
    assert.equal(active(state, heavy.host).expiration.remaining, 0.5);
    assert.equal(hostLayer(state, heavy.host), "AIR");
    state = advance(state, 1);
    assert.equal(hostLayer(state, heavy.host), "GROUND");
    assert.equal(active(state, heavy.host), undefined);
});

function hostLayer(state, host) {
    return host.get(state).layer.type;
}

test("levitate ends existing unbalance and pulls; subsequent forces are denied until landing", () => {
    const { state, host, ground } = setup();
    const pulled = pull.apply(state, ground, host, {
        scope: ground,
        point: { type: "FIXED", position: [1, 1] },
        forceLevel: 0, nearStop: [], brake: "ONCE",
    });
    assert.ok(pulled.value);
    const moved = unbalance.applyImpulse(pulled.state, host, [2, 0]);
    assert.ok(moved.value);
    let next = applyLevitate(moved.state, host, ground, 3);
    assert.equal(moved.value.get(next), undefined);
    assert.equal(pulled.value.get(next), undefined);
    assert.equal(host.get(next).shiftable.unbalance, null);
    assert.deepEqual(unbalance.applyImpulse(next, host, [2, 0]), { state: next, value: null });
    next = advance(next, 3);
    assert.ok(unbalance.applyImpulse(next, host, [2, 0]).value);
});

test("levitate rejects air units and zero durations, and cleanup preserves independent control restrictions", () => {
    const flying = setup({ type: "AIR" });
    assert.equal(applyLevitate(flying.state, flying.host, null, 5), flying.state);
    const { state, host } = setup();
    assert.equal(applyLevitate(state, host, null, 0), state);
    assert.equal(applyLevitate(state, { get: () => undefined }, null, 1), state);
    assert.equal(applyLevitate(state, units.ref(get(state, 2)), null, 1), state);
    const stunned = effects.install(state, host, stun, effectInitial);
    let next = applyLevitate(stunned.state, host, null, 2);
    next = effects.remove(next, effects.ref(active(next, host)));
    assert.equal(host.get(next).layer.type, "GROUND");
    assert.equal(facing.turn(next, host, "LEFT"), next);
    next = effects.remove(next, stunned.value);
    assert.equal(host.get(facing.turn(next, host, "LEFT")).facing.direction, "LEFT");
});

test("levitate stops entry settlement when a release hook removes it and starts a new unbalance", () => {
    const setupResult = setup();
    let { state } = setupResult;
    const { host, ground, action } = setupResult;
    const started = actions.start(state, actions.ref(host.get(state).action.actions.get(action)));
    assert.ok(started.value);
    state = blocking.acquire(started.state, ground, host);
    state = units.update(state, host, units.setHook(blockable.released, {
        id: "remove-levitate",
        priority: 0,
        invoke(current) {
            current = effects.remove(current, effects.ref(active(current, host)));
            const impulse = unbalance.applyImpulse(current, host, [2, 0]);
            assert.ok(impulse.value);
            return { state: impulse.state, value: undefined };
        },
    }));
    state = applyLevitate(state, host, ground, 4);
    assert.equal(active(state, host), undefined);
    assert.equal(host.get(state).layer.type, "GROUND");
    assert.ok(shiftable.isUnbalanced(host.get(state)));
    assert.equal(started.value.get(state)?.lifecycle, "ACTIVE");
});

test("levitate releases its original blocking offset before notification and preserves a replacement relation", () => {
    const setupResult = setup();
    let { state } = setupResult;
    const { host, ground } = setupResult;
    state = blocking.acquire(state, ground, host);
    const original = host.get(state).blockable.relation;
    assert.ok(original);
    assert.ok(host.get(state).blockable.offset);

    let replacement;
    state = units.update(state, host, units.setHook(blockable.released, {
        id: "replace-relation",
        priority: 0,
        invoke(current) {
            assert.equal(host.get(current).blockable.offset, null);
            current = effects.remove(current, effects.ref(active(current, host)));
            current = blocking.acquire(current, ground, host);
            replacement = host.get(current).blockable;
            assert.ok(replacement.relation);
            assert.notEqual(replacement.relation, original);
            assert.ok(replacement.offset);
            return { state: current, value: undefined };
        },
    }));
    state = applyLevitate(state, host, ground, 4);
    assert.equal(active(state, host), undefined);
    assert.equal(host.get(state).layer.type, "GROUND");
    assert.equal(host.get(state).blockable.relation, replacement.relation);
    assert.equal(host.get(state).blockable.offset, replacement.offset);
    assert.equal(blocking.blockerOf(state, host), ground);
});

test("levitate stops cancelling subsequent actions when the first cancellation disables the effect", () => {
    const { state, host, ground, action, other } = setup({
        twoActions: true,
        onEnd(current, owner) {
            return effects.setEnabled(current, effects.ref(active(current, owner)), false);
        },
    });
    const first = actions.start(state, actions.ref(host.get(state).action.actions.get(action)));
    const second = actions.start(first.state, actions.ref(host.get(first.state).action.actions.get(other)));
    assert.ok(first.value);
    assert.ok(second.value);
    const next = applyLevitate(second.state, host, ground, 4);
    assert.equal(first.value.get(next), undefined);
    assert.equal(second.value.get(next)?.lifecycle, "ACTIVE");
    assert.equal(active(next, host).lifecycle, "INACTIVE");
    assert.equal(host.get(next).layer.type, "GROUND");
});

test("levitate immunity suppresses lift while preserving its remaining lifetime", () => {
    const { state, host, ground } = setup();
    const lifted = applyLevitate(state, host, ground, 5);
    const reference = effects.ref(active(lifted, host));
    const immune = effects.install(lifted, host, levitateImmunity, effectInitial);
    assert.equal(reference.get(immune.state).lifecycle, "INACTIVE");
    assert.equal(hostLayer(immune.state, host), "GROUND");
    const elapsed = advance(immune.state, 2);
    assert.equal(reference.get(elapsed).expiration.remaining, 3);
    const resumed = effects.remove(elapsed, immune.value);
    assert.equal(reference.get(resumed).lifecycle, "ACTIVE");
    assert.equal(hostLayer(resumed, host), "AIR");
    const expired = advance(resumed, 3);
    assert.equal(reference.get(expired), undefined);
    assert.equal(hostLayer(expired, host), "GROUND");
});
