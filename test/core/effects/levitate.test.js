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
import * as layer from "../../../dist/core/unit/capability/layer/index.js";
import * as locomotion from "../../../dist/core/unit/capability/locomotion/index.js";
import * as skills from "../../../dist/core/unit/capability/skill/index.js";
import { blocker, blockable } from "../../../dist/core/unit/capability/blocking/index.js";
import { pull, shiftable, unbalance } from "../../../dist/core/unit/capability/shifting/index.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import {
    applyForceLevitate, applyLevitate, groundBound, groundBoundAnti, groundBoundImmunity,
    hasEffectiveLevitate, isGroundBound, isLevitated, levitate, levitateAnti, levitateImmunity,
    stun, suppressWhile,
} from "../../../dist/core/effects/abnormal/index.js";

function setup({ mass = 3, type = "GROUND", onEnd = state => state, twoActions = false, asBlocker = false } = {}) {
    const action = {
        id: "held", normalAttack: false, applyWay: "NONE", period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: state => state,
        onEnd,
    };
    const skill = {
        id: "skill", initialize: state => ({ state, value: {} }),
        sp: { initial: 10, capacity: 10, recovery: { type: "TIME" }, recoverySpeed: attribute(1), recoveryMultiplier: attribute(1) },
        activation: { trigger: "MANUAL", startup: null, ignoreRestrictions: [], requirement: 10, cost: 10, initialize: () => ({ state: {}, duration: { type: "INFINITE" } }) },
    };
    const other = { ...action, id: "other", onEnd: state => state };
    const definition = {
        id: "lifted-unit",
        hooks: Hooks.empty(),
        layer: { type },
        ...(asBlocker
            ? { blocker: { calculateOffset: blocking.calculateOffset, capacity: 1, rule: { ...blocker.ground, radius: 2 }, restrictions: [] } }
            : { blockable: { volume: 1, restrictions: [] } }),
        action: { speed: attribute(100, 20), interval: attribute(10), engagementAttack: null, definitions: twoActions ? [action, other] : [action] },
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
        ...(asBlocker ? [{
            definition: {
                id: "target", hooks: Hooks.empty(), layer: { type: "GROUND" },
                blockable: { volume: 1, restrictions: [] },
            },
            hooks: Hooks.empty(), position: [2.5, 1], initial: {},
        }] : []),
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
    assert.equal(layer.resolveType(host.get(state)), "AIR");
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
    assert.equal(layer.resolveType(host.get(state)), "GROUND");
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
    return layer.resolveType(host.get(state));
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
    assert.equal(isLevitated(flying.state, flying.host), false);
    assert.equal(applyLevitate(flying.state, flying.host, null, 5), flying.state);
    const { state, host } = setup();
    assert.equal(applyLevitate(state, host, null, 0), state);
    const vanished = units.remove(state, host, { reason: "SCRIPT" });
    assert.equal(applyLevitate(vanished, host, null, 1), vanished);
    assert.equal(applyLevitate(state, units.ref(get(state, 2)), null, 1), state);
    const stunned = effects.install(state, host, stun, effectInitial);
    let next = applyLevitate(stunned.state, host, null, 2);
    next = effects.remove(next, effects.ref(active(next, host)));
    assert.equal(layer.resolveType(host.get(next)), "GROUND");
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
    assert.equal(layer.resolveType(host.get(state)), "GROUND");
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
    assert.equal(layer.resolveType(host.get(state)), "GROUND");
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
    assert.equal(layer.resolveType(host.get(next)), "GROUND");
});

test("levitate immunity suppresses lift while preserving its remaining lifetime", () => {
    const { state, host, ground } = setup();
    const lifted = applyLevitate(state, host, ground, 5);
    const immune = effects.install(lifted, host, levitateImmunity, effectInitial);
    assert.equal(hostLayer(immune.state, host), "GROUND");
    const elapsed = advance(immune.state, 2);
    const resumed = effects.remove(elapsed, immune.value);
    assert.equal(hostLayer(resumed, host), "AIR");
    const expired = advance(resumed, 3);
    assert.equal(hostLayer(expired, host), "GROUND");
});

test("only first and last effective raw sources change the layer-control presence period", () => {
    const { state, host, ground } = setup();
    const g1 = effects.install(state, host, groundBound, effectInitial);
    const l1 = effects.install(g1.state, host, levitate, effectInitial);
    const originalGround = host.get(l1.state).layer.contributions.find(entry => entry.id === groundBound.id);
    const originalLift = host.get(l1.state).layer.contributions.find(entry => entry.id === levitate.id);
    const g2 = effects.install(l1.state, host, groundBound, effectInitial);
    const l2 = effects.install(g2.state, host, levitate, effectInitial);
    let next = effects.remove(effects.remove(l2.state, g1.value), l1.value);
    assert.equal(hostLayer(next, host), "AIR");
    assert.ok(host.get(next).layer.contributions.includes(originalGround));
    assert.ok(host.get(next).layer.contributions.includes(originalLift));

    // A bulk immunity removes the whole lift presence period, not the raw instances.
    const l3 = effects.install(next, host, levitate, effectInitial);
    const immune = effects.install(l3.state, host, levitateImmunity, effectInitial);
    assert.equal(hostLayer(immune.state, host), "GROUND");
    assert.equal(l2.value.get(immune.state).lifecycle, "INACTIVE");
    assert.equal(l3.value.get(immune.state).lifecycle, "INACTIVE");
    assert.ok(!host.get(immune.state).layer.contributions.includes(originalLift));
    assert.equal(applyLevitate(immune.state, host, ground, 5), immune.state);
    next = effects.remove(immune.state, immune.value);
    const restored = host.get(next).layer.contributions.find(entry => entry.id === levitate.id);
    assert.notEqual(restored, originalLift);
    assert.equal(hostLayer(next, host), "AIR");
    next = effects.remove(next, l2.value);
    assert.ok(host.get(next).layer.contributions.includes(restored));
    next = effects.remove(next, l3.value);
    assert.equal(hostLayer(next, host), "GROUND");
    assert.ok(host.get(next).layer.contributions.includes(originalGround));

    const anti = effects.install(next, host, groundBoundAnti, effectInitial);
    assert.equal(g2.value.get(anti.state), undefined);
    assert.deepEqual(host.get(anti.state).layer.contributions, []);
    assert.equal(effects.install(anti.state, host, groundBound, effectInitial).value, null);
});

test("ground-bound wins over raw levitate until re-enabled, and only raw movement is forbidden", () => {
    const { state, host, ground, action } = setup();
    assert.equal(isGroundBound(state, host), false);
    const moving = units.update(state, host, locomotion.setTarget({ nextPoint: [5, 1], goal: [5, 1] }));
    const lifting = effects.install(moving, host, levitate, effectInitial);
    const held = effects.install(lifting.state, host, groundBound, effectInitial);
    let next = held.state;
    assert.equal(hostLayer(next, host), "GROUND");
    assert.equal(isGroundBound(next, host), true);
    assert.equal(isLevitated(next, host), false);
    assert.equal(locomotion.advance(next, host), next);
    assert.ok(actions.start(next, actions.ref(host.get(next).action.actions.get(action))).value);
    assert.ok(skills.activate(next, skills.ref(host.get(next).skill), null).value);
    assert.notEqual(facing.turn(next, host, "LEFT"), next);
    assert.ok(unbalance.applyImpulse(next, host, [2, 0]).value);
    assert.equal(blocking.blockerOf(blocking.acquire(next, ground, host), host), ground);
    assert.equal(applyLevitate(next, host, ground, 10), next);

    const immune = effects.install(next, host, groundBoundImmunity, effectInitial);
    assert.equal(held.value.get(immune.state).lifecycle, "INACTIVE");
    assert.equal(hostLayer(immune.state, host), "AIR");
    assert.equal(isGroundBound(immune.state, host), false);
    assert.equal(isLevitated(immune.state, host), true);
    next = effects.remove(immune.state, immune.value);
    assert.equal(hostLayer(next, host), "GROUND");
    assert.equal(lifting.value.get(next).lifecycle, "ACTIVE");
    next = blocking.acquire(next, ground, host);
    const relation = host.get(next).blockable.relation;
    const offset = host.get(next).blockable.offset;
    assert.ok(relation);
    assert.ok(offset);
    next = effects.remove(next, lifting.value);
    assert.equal(host.get(next).blockable.relation, relation);
    assert.equal(host.get(next).blockable.offset, offset);
    next = blockable.release(next, host);
    assert.notEqual(locomotion.advance(next, host), next);
});

test("force levitate reapplies to a qualifying target and keeps its effective flag when ground-bound wins", () => {
    const { state, host, ground } = setup({ type: "AIR", mass: 4 });
    assert.equal(applyForceLevitate(state, host, ground, 8), state);

    const rawGround = { id: "ordinary-layer", group: { id: "layer", priority: 0 }, value: "GROUND" };
    const walking = units.update(state, host, layer.setContribution(rawGround));
    const lifted = applyLevitate(walking, host, ground, 2);
    assert.equal(hasEffectiveLevitate(lifted, host), true);
    let next = applyForceLevitate(lifted, host, ground, 8);
    assert.notEqual(next, lifted);

    const held = effects.install(next, host, groundBound, effectInitial);
    next = units.update(held.state, host, layer.removeContribution(rawGround.id));
    next = advance(next, 1);
    assert.equal(isGroundBound(next, host), true);
    assert.equal(isLevitated(next, host), false);
    assert.equal(hasEffectiveLevitate(next, host), true);

    const immune = effects.install(next, host, levitateImmunity, effectInitial);
    assert.equal(hasEffectiveLevitate(immune.state, host), true);
    assert.equal(applyForceLevitate(immune.state, host, ground, 8), immune.state);
    next = effects.remove(immune.state, immune.value);
    assert.equal(isLevitated(next, host), true);
    next = advance(next, 3);
    assert.equal(hasEffectiveLevitate(next, host), false);
    assert.equal(isGroundBound(next, host), true);

    next = applyForceLevitate(next, host, ground, 8);
    assert.equal(isLevitated(next, host), true);
    const anti = effects.install(next, host, levitateAnti, effectInitial);
    assert.equal(hasEffectiveLevitate(anti.state, host), false);
    assert.equal(applyForceLevitate(anti.state, host, ground, 8), anti.state);
});

test("layer restoration uses the definition fallback or an independent lower-priority contribution", () => {
    const { state, host, air } = setup({ type: "AIR" });
    const blocked = blocking.acquire(state, air, host);
    const flying = effects.install(blocked, host, levitate, effectInitial);
    assert.equal(hostLayer(flying.state, host), "AIR");
    assert.equal(host.get(flying.state).blockable.offset, null);
    assert.equal(blocking.blockerOf(flying.state, host), undefined);
    const grounded = effects.install(flying.state, host, groundBound, effectInitial);
    assert.equal(hostLayer(grounded.state, host), "GROUND");
    let next = effects.remove(effects.remove(grounded.state, flying.value), grounded.value);
    assert.equal(hostLayer(next, host), "AIR");

    const held = effects.install(next, host, groundBound, effectInitial);
    const lift = effects.install(held.state, host, levitate, effectInitial);
    const ordinary = { id: "ordinary-layer", group: { id: "layer", priority: 0 }, value: "GROUND" };
    next = units.update(lift.state, host, layer.setContribution(ordinary));
    assert.equal(hostLayer(next, host), "AIR");
    next = effects.remove(effects.remove(next, held.value), lift.value);
    assert.equal(hostLayer(next, host), "GROUND");
    assert.deepEqual(host.get(next).layer.contributions, [ordinary]);

    const liftAgain = effects.install(next, host, levitate, effectInitial);
    assert.equal(hostLayer(liftAgain.state, host), "AIR");
    next = effects.remove(liftAgain.state, liftAgain.value);
    assert.equal(hostLayer(next, host), "GROUND");
    next = units.update(next, host, layer.removeContribution(ordinary.id));
    assert.equal(hostLayer(next, host), "AIR");
});

test("same-layer ground-bound edges release inbound blocking exactly once, preserving replacement relations", () => {
    const { state, host, ground } = setup();
    let replacements = 0;
    let next = blocking.acquire(state, ground, host);
    next = units.update(next, host, units.setHook(blockable.released, {
        id: "reacquire",
        priority: 0,
        invoke(current) {
            assert.equal(host.get(current).blockable.offset, null);
            replacements++;
            return { state: blocking.acquire(current, ground, host), value: undefined };
        },
    }));
    const g1 = effects.install(next, host, groundBound, effectInitial);
    const first = host.get(g1.state).blockable.relation;
    assert.ok(first);
    assert.equal(replacements, 1);
    const g2 = effects.install(g1.state, host, groundBound, effectInitial);
    next = effects.remove(g2.state, g1.value);
    assert.equal(host.get(next).blockable.relation, first);
    assert.equal(replacements, 1);
    next = effects.remove(next, g2.value);
    assert.notEqual(host.get(next).blockable.relation, first);
    assert.ok(host.get(next).blockable.relation);
    assert.equal(replacements, 2);
});

test("suppression watches actual layer control, not layer value or raw presence", () => {
    const { state, host } = setup({ type: "AIR" });
    const talent = { id: "layer-talent", group: null, initialize: () => ({}) };
    const liftTalent = effects.install(state, host, suppressWhile(talent, ["LEVITATE"]), effectInitial);
    const groundTalent = effects.install(liftTalent.state, host, suppressWhile(talent, ["GROUND_BOUND"]), effectInitial);
    const activeBoth = current => assert.deepEqual(
        [liftTalent.value.get(current).lifecycle, groundTalent.value.get(current).lifecycle],
        ["ACTIVE", "ACTIVE"],
    );
    activeBoth(groundTalent.state);
    const lift = effects.install(groundTalent.state, host, levitate, effectInitial);
    const ground = effects.install(lift.state, host, groundBound, effectInitial);
    assert.equal(liftTalent.value.get(ground.state).lifecycle, "ACTIVE");
    assert.equal(groundTalent.value.get(ground.state).lifecycle, "INACTIVE");
    let next = effects.remove(ground.state, ground.value);
    assert.equal(liftTalent.value.get(next).lifecycle, "INACTIVE");
    assert.equal(groundTalent.value.get(next).lifecycle, "ACTIVE");
    next = effects.remove(next, lift.value);
    activeBoth(next);
    assert.throws(() => suppressWhile(groundBound, ["GROUND_BOUND"]), /own control/);
});

test("levitate entry settlement follows uninterrupted winning presence when its initiating source ends", () => {
    const { state, host, ground, action } = setup();
    const started = actions.start(state, actions.ref(host.get(state).action.actions.get(action)));
    let next = blocking.acquire(started.state, ground, host);
    let successor;
    next = units.update(next, host, units.setHook(blockable.released, {
        id: "replace-raw-source",
        priority: 0,
        invoke(current) {
            const first = effects.ref(active(current, host));
            const added = effects.install(current, host, levitate, effectInitial);
            successor = added.value;
            current = effects.remove(added.state, first);
            return { state: current, value: undefined };
        },
    }));
    next = applyLevitate(next, host, ground, 5);
    assert.equal(successor.get(next).lifecycle, "ACTIVE");
    assert.equal(hostLayer(next, host), "AIR");
    assert.equal(started.value.get(next), undefined);
});


test("ground-bound edges alone preserve outbound blocking but winning levitate entry releases it", () => {
    const { state, host } = setup({ type: "AIR", asBlocker: true });
    const target = units.ref(get(state, 3));
    const blocked = blocking.acquire(state, host, target);
    const relation = target.get(blocked).blockable.relation;
    assert.ok(relation);
    const held = effects.install(blocked, host, groundBound, effectInitial);
    assert.equal(target.get(held.state).blockable.relation, relation);
    let next = effects.remove(held.state, held.value);
    assert.equal(target.get(next).blockable.relation, relation);

    const heldAgain = effects.install(next, host, groundBound, effectInitial);
    const lifted = effects.install(heldAgain.state, host, levitate, effectInitial);
    assert.equal(target.get(lifted.state).blockable.relation, null);
    assert.deepEqual(host.get(lifted.state).blocker.relations, []);
    assert.equal(blocking.acquire(lifted.state, host, target), lifted.state);
});

test("simultaneous levitate entry and ground-bound exit release only once", () => {
    const { state, host, ground } = setup();
    const held = effects.install(state, host, groundBound, effectInitial);
    let next = blocking.acquire(held.state, ground, host);
    const original = host.get(next).blockable.relation;
    assert.ok(original);

    let replacement;
    let notifications = 0;
    next = units.update(next, host, units.setHook(blockable.released, {
        id: "reacquire-on-combined-edge",
        priority: 0,
        invoke(current) {
            notifications++;
            assert.equal(host.get(current).blockable.offset, null);
            assert.equal(hostLayer(current, host), "AIR");
            current = effects.remove(current, effects.ref(active(current, host)));
            assert.equal(hostLayer(current, host), "GROUND");
            current = blocking.acquire(current, ground, host);
            replacement = host.get(current).blockable.relation;
            assert.ok(replacement);
            assert.notEqual(replacement, original);
            return { state: current, value: undefined };
        },
    }));
    next = applyLevitate(next, host, ground, 5);
    assert.equal(notifications, 1);
    assert.equal(host.get(next).blockable.relation, replacement);
    assert.ok(host.get(next).blockable.offset);
});
