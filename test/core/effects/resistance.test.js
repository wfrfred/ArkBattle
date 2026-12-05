// Contract: [Effect](../../../docs/architecture/effect.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../../helpers/battle.js";
import { effectInitial } from "../../helpers/effect.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as effects from "../../../dist/core/effect/index.js";
import * as units from "../../../dist/core/unit/index.js";
import { resistance, abnormalResistance, resolveResistance } from "../../../dist/core/effects/abnormal/index.js";

const plain = id => ({ id, group: null, initialize: () => ({}) });
const timed = (duration, resistable = true) => ({
    ...effectInitial, resistable,
    expiration: { type: "DURATION", duration, remaining: duration, rate: [] },
});
const tick = state => effects.advance({ ...state, tick: state.tick + 1 });
const remaining = (ref, state) => ref.get(state).expiration.remaining;
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);

function fixture() {
    const state = battle([{
        hooks: Hooks.empty(), initial: {}, position: [1, 1],
        definition: { id: "receiver", hooks: Hooks.empty() },
    }]);
    return { state, host: units.ref(get(state, 0)) };
}

test("specialist resistance sums active sources per raw identity, then picks the largest matching ratio", () => {
    const { state, host } = fixture();
    const a = plain("test/a");
    const b = plain("test/b");
    const root = effects.composeEffect(plain("test/combined"), [a, b]);
    const combined = effects.install(state, host, root, timed(100));
    const standalone = effects.install(combined.state, host, b, timed(100));
    const unrelated = effects.install(standalone.state, host, plain("unrelated"), timed(100));
    const nonresistable = effects.install(unrelated.state, host, root, timed(100, false));
    const ordinary = effects.install(nonresistable.state, host, resistance(0.5), effectInitial);
    const a1 = effects.install(ordinary.state, host, abnormalResistance(a, 0.2), effectInitial);
    const a2 = effects.install(a1.state, host, abnormalResistance(a, 0.3), effectInitial);
    const b1 = effects.install(a2.state, host, abnormalResistance(b, 0.4), effectInitial);
    let work = effects.setEnableRestriction(b1.state, host, {
        id: "suppress-a", group: null,
        value: { allows: (_battle, { self }) => self.definition !== a },
    });
    const aPart = effects.componentsOf(work, combined.value).find(effect => effect.definition === a);
    assert.equal(aPart.lifecycle, "INACTIVE");
    assert.deepEqual(resolveResistance(work, host, root), { ordinary: 0.5, abnormal: 0.5 });
    work = tick(work);
    assert.equal(remaining(combined.value, work), 96);
    near(remaining(standalone.value, work), 100 - 1 / (0.5 * 0.6));
    assert.equal(remaining(unrelated.value, work), 98);
    assert.equal(remaining(nonresistable.value, work), 99);

    // Static root identity, not the current set of live components, determines matching.
    work = effects.remove(work, effects.ref(aPart));
    work = tick(work);
    assert.equal(remaining(combined.value, work), 92);

    work = effects.setEnabled(work, a2.value, false);
    assert.deepEqual(resolveResistance(work, host, root), { ordinary: 0.5, abnormal: 0.4 });
    work = tick(work);
    near(remaining(combined.value, work), 92 - 1 / (0.5 * 0.6));

    work = effects.remove(work, ordinary.value);
    assert.deepEqual(resolveResistance(work, host, root), { ordinary: null, abnormal: 0.4 });
    const before = remaining(combined.value, work);
    work = tick(work);
    near(remaining(combined.value, work), before - 1 / 0.6);
});

test("one provider can explicitly cover a family of actual definition IDs without counting two matches twice", () => {
    const { state, host } = fixture();
    const a = plain("test/a");
    const b = plain("test/b");
    const root = effects.composeEffect(plain("test/combined"), [a, b]);
    const family = abnormalResistance([a, b, a], 0.3);
    const provider = effects.install(state, host, family, effectInitial);
    const second = effects.install(provider.state, host, family, effectInitial);
    const rootEffect = effects.install(second.state, host, root, timed(100));
    const bEffect = effects.install(rootEffect.state, host, b, timed(100));
    const unrelated = effects.install(bEffect.state, host, plain("test/a/child"), timed(100));
    assert.deepEqual(resolveResistance(unrelated.state, host, root), { ordinary: null, abnormal: 0.6 });
    const work = tick(unrelated.state);
    assert.equal(remaining(rootEffect.value, work), 97.5);
    assert.equal(remaining(bEffect.value, work), 97.5);
    assert.equal(remaining(unrelated.value, work), 99);
});

test("ordinary and specialist resistance share a single denominator clamp and raw budget", () => {
    const { state, host } = fixture();
    const status = plain("test/status");
    const effect = effects.install(state, host, status, timed(5000));
    const ordinary = effects.install(effect.state, host, resistance(0.98), effectInitial);
    const specialized = effects.install(ordinary.state, host, abnormalResistance(status, 0.99), effectInitial);
    let work = tick(specialized.state);
    assert.equal(remaining(effect.value, work), 4000);
    work = effects.remove(work, ordinary.value);
    work = tick(work);
    near(remaining(effect.value, work), 3900);
    work = effects.install(work, host, abnormalResistance(status, 0.2), effectInitial).state;
    assert.equal(resolveResistance(work, host, status).abnormal, 1.19);
    work = tick(work);
    near(remaining(effect.value, work), 2900);
    assert.throws(() => abnormalResistance(status, -0.1), RangeError);
    assert.throws(() => abnormalResistance(status, NaN), RangeError);
});

test("resistance lookup excludes an unavailable derived provider and a component of a disabled parent during callbacks", () => {
    const { state, host } = fixture();
    const status = plain("test/status");
    const provider = resistance(0.5);
    const samples = [];
    const parent = {
        ...plain("test/parent"),
        onDisable(current) {
            samples.push(resolveResistance(current, host, status));
            return current;
        },
    };
    const root = effects.install(state, host, parent, effectInitial);
    const child = effects.install(root.state, host, provider, { ...effectInitial, scopes: [root.value] });
    const removed = effects.remove(child.state, root.value);
    assert.deepEqual(samples, [{ ordinary: null, abnormal: 0 }]);
    assert.equal(child.value.get(removed), undefined);

    const combined = effects.install(removed, host, effects.composeEffect(parent, [provider]), effectInitial);
    const disabled = effects.setEnabled(combined.state, combined.value, false);
    assert.deepEqual(samples, [
        { ordinary: null, abnormal: 0 },
        { ordinary: null, abnormal: 0 },
    ]);
    assert.equal(resolveResistance(disabled, host, status).ordinary, null);
});

test("a stack-group specialist provider contributes its actual layers and updates without reinstalling the rate rule", () => {
    const { state, host } = fixture();
    const status = plain("test/status");
    const stacked = {
        ...abnormalResistance(status, 0.3),
        group: {
            id: "test/stacked-resistance", type: "STACK", maxCount: 4,
            maxEffectiveCount: null, refreshAtMax: false, expirationPolicy: "END",
        },
    };
    const first = effects.install(state, host, stacked, effectInitial);
    const second = effects.install(first.state, host, stacked, effectInitial);
    assert.equal(second.value, first.value);
    assert.equal(second.value.get(second.state).stackCount, 2);
    near(resolveResistance(second.state, host, status).abnormal, 0.6);
    const decreased = effects.decreaseStack(second.state, first.value, 1);
    near(resolveResistance(decreased, host, status).abnormal, 0.3);
});
