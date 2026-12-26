// Contract: [Effect](../../../../../docs/architecture/effect.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";
import { effectInitial } from "../../helpers/effect.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as effects from "../../../dist/core/effect/index.js";
import * as timer from "../../../dist/core/common/timer.js";
import * as units from "../../../dist/core/unit/index.js";
import { acquired, resistance, abnormalResistance, resolveResistance } from "../../../dist/core/effects/abnormal/index.js";

const plain = id => ({ id, group: null, initialize: () => ({}) });
const timed = (duration, resistable = true) => ({
    ...effectInitial, resistable,
    expiration: effects.duration(duration),
});
const tick = state => effects.advance({ ...state, tick: state.tick + 1 });
const remaining = (ref, state) => ref.get(state).expiration.remaining;
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);

function fixture() {
    const { state, ref: host } = spawn(battle(), { id: "receiver", hooks: Hooks.empty() }, [1, 1]);
    return { state, host };
}

test("ordinary resistance keeps acquired notifications on either side of the host effect start", () => {
    const { state, host } = fixture();
    const trace = [];
    const record = (current, event) => {
        trace.push(event);
        return { state: current, value: undefined };
    };
    const observer = effects.install(state, host, plain("test/observer"), effectInitial);
    const listening = effects.setStartedHook(observer.state, observer.value, {
        id: `@effect/${observer.value.get(observer.state).id}/observe`, priority: 0,
        invoke: current => record(current, "STARTED"),
    });
    const watching = units.update(listening, host, units.setHook(acquired, {
        id: "test/acquired", priority: 0, invoke: record,
    }));
    const active = effects.install(watching, host, resistance(0.5), effectInitial);
    const paused = effects.setEnabled(active.state, active.value, false);
    effects.setEnabled(paused, active.value, true);
    assert.deepEqual(trace, ["ORDINARY_START", "STARTED", "ENABLED", "ENABLED"]);
});

test("ordinary resistance picks the strongest candidate; specialist families sum per raw identity, then pick the largest ratio", () => {
    const { state, host } = fixture();
    const a = plain("test/a");
    const b = plain("test/b");
    const root = effects.composeEffect(plain("test/combined"), [a, b]);
    const combined = effects.install(state, host, root, timed(100));
    const standalone = effects.install(combined.state, host, b, timed(100));
    const unrelated = effects.install(standalone.state, host, plain("test/a/child"), { ...effectInitial, resistable: true });
    const nonresistable = effects.install(unrelated.state, host, root, timed(100, false));
    const weaker = effects.install(nonresistable.state, host, resistance(0.25), effectInitial);
    const ordinary = effects.install(weaker.state, host, resistance(0.5), effectInitial);
    const a1 = effects.install(ordinary.state, host, abnormalResistance([a, b, a], 0.2), effectInitial);
    const a2 = effects.install(a1.state, host, abnormalResistance(a, 0.3), effectInitial);
    const b1 = effects.install(a2.state, host, abnormalResistance(b, 0.2), effectInitial);
    let work = effects.setEnableRestriction(b1.state, host, {
        id: "suppress-a", group: null,
        value: { allows: (_battle, { self }) => self.definition !== a },
    });
    const aPart = effects.componentsOf(work, combined.value).find(effect => effect.definition === a);
    assert.equal(aPart.lifecycle, "INACTIVE");
    work = tick(work);
    assert.equal(remaining(combined.value, work), 96);
    near(remaining(standalone.value, work), 100 - 1 / (0.5 * 0.6));
    assert.equal(effects.resolveRate(work, unrelated.value.get(work)), 2);
    assert.equal(remaining(nonresistable.value, work), 99);

    // Static root identity, not the current set of live components, determines matching.
    work = effects.remove(work, effects.ref(aPart));
    work = tick(work);
    assert.equal(remaining(combined.value, work), 92);

    work = effects.setEnabled(work, a2.value, false);
    work = tick(work);
    near(remaining(combined.value, work), 92 - 1 / (0.5 * 0.6));

    work = effects.setEnabled(work, ordinary.value, false);
    let before = remaining(combined.value, work);
    work = tick(work);
    near(remaining(combined.value, work), before - 1 / 0.6);
    work = effects.remove(work, ordinary.value);
    before = remaining(combined.value, work);
    work = tick(work);
    near(remaining(combined.value, work), before - 1 / (0.75 * 0.6));
    work = effects.remove(work, weaker.value);
    before = remaining(combined.value, work);
    work = tick(work);
    near(remaining(combined.value, work), before - 1 / 0.6);
});

test("ordinary periods consume the full resistance step through the expiration tick", () => {
    const { state, host } = fixture();
    const frames = [];
    const provider = effects.install(state, host, resistance(0.3), effectInitial);
    const periodic = effects.install(provider.state, host, {
        ...plain("test/periodic"),
        initialize: () => timer.periodic(30),
        onTick(current, self) {
            const next = timer.advance(self.state, effects.resolveRate(current, self));
            if (next.triggered) frames.push(current.tick);
            return effects.setState(current, self.ref, next.timer);
        },
    }, timed(119.5));
    let work = periodic.state;
    for (let i = 0; i < 84; i++) work = tick(work);
    assert.deepEqual(frames, [21, 42, 63, 84]);
    assert.equal(periodic.value.get(work), undefined);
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
    assert.throws(() => resistance(1.1), RangeError);
    assert.doesNotThrow(() => resistance(1));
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

test("a stack-group specialist provider contributes actual rather than effective layers and updates without reinstalling the rate rule", () => {
    const { state, host } = fixture();
    const status = plain("test/status");
    const stacked = {
        ...abnormalResistance(status, 0.3),
        group: {
            id: "test/stacked-resistance", type: "STACK", maxCount: 4,
            merge: (current) => current + 1,
            maxEffectiveCount: 1, refreshAtMax: false, expirationPolicy: "END",
        },
    };
    const timedStatus = effects.install(state, host, status, timed(100));
    const first = effects.install(timedStatus.state, host, stacked, { ...effectInitial, stackCount: 1 });
    const second = effects.install(first.state, host, stacked, { ...effectInitial, stackCount: 1 });
    assert.equal(second.value, first.value);
    assert.equal(effects.stacks(second.value.get(second.state)), 1);
    const work = tick(second.state);
    near(remaining(timedStatus.value, work), 97.5);
    const decreased = effects.decreaseStack(work, first.value, 1);
    near(remaining(timedStatus.value, tick(decreased)), 97.5 - 1 / 0.7);
});
