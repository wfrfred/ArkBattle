// Contract: [Elemental](../../../../../docs/architecture/elemental.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../../helpers/battle.js";
import { elemental as defineElemental, vitality as defineVitality } from "../../helpers/attribute.js";
import { actionCapability } from "../../helpers/actions.js";
import { effectInitial } from "../../helpers/effect.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as elemental from "../../../dist/core/unit/capability/elemental/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import * as units from "../../../dist/core/unit/index.js";
import { enemyBursts } from "../../../dist/core/effects/elemental/index.js";
import * as rng from "../../../dist/core/battle/rng.js";
import {
    paralysisStacks as layers, paralysisMechanism, isParalyzed, applyParalysis, triggerParalysis,
    paralysisLimit, paralysisRetention, paralysisOverflow, paralysisTriggered, paralysisImmunity,
    palsying, palsyingStarted, palsyingImmunity, isPalsying, resistance, abnormalResistance, stunAnti, silenceable,
} from "../../../dist/core/effects/abnormal/index.js";
import { dispatchReleaseAttempt } from "../../../dist/core/unit/capability/action/release.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import * as epDamage from "../../../dist/core/battle/resource/ep/damage/index.js";

const action = {
    id: "test-action", normalAttack: false, applyWay: "NONE", period: { type: "FIXED", ticks: 0 },
    initialize: state => ({ state, value: {} }),
    prepare: state => ({ state, value: {} }),
    onTick: state => state,
};

function setup() {
    const state = battle([{
        hooks: Hooks.empty(), initial: {}, position: [1, 1],
        definition: {
            id: "receiver", hooks: Hooks.empty(),
            action: actionCapability(action),
            vitality: defineVitality(100000),
            elemental: defineElemental(enemyBursts),
        },
    }]);
    return { state, host: units.ref(get(state, 0)) };
}

function burst(state, host) {
    const request = {
        source: null, target: host, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE",
        parameters: { type: "NEURAL", power: 1000 },
    };
    return epDamage.deal(state, request).state;
}

function advance(state, tick) {
    while (state.tick < tick) {
        state = effects.advance({ ...state, tick: state.tick + 1 });
        state = elemental.advance(state, units.ref(get(state, 0)));
    }
    return state;
}

const paralysis = (state, host) =>
    effects.forHost(state, host).find(effect => effect.definition.id === paralysisMechanism.id);

test("only the first effective tremor notifies, independently of paralysis triggers", () => {
    const { state, host } = setup();
    const starts = [];
    let current = units.update(state, host, units.setHook(palsyingStarted, {
        id: "observe-tremor", priority: 0,
        invoke(state, target) {
            starts.push(target);
            return { state, value: undefined };
        },
    }));
    current = units.update(current, host, units.setHook(paralysisTriggered, {
        id: "unexpected", priority: 0, invoke() { assert.fail("unexpected trigger"); },
    }));
    const immune = effects.install(current, host, palsyingImmunity, effectInitial);
    current = triggerParalysis(applyParalysis(immune.state, host, 1), host);
    assert.deepEqual(starts, []);
    current = effects.remove(current, immune.value);
    assert.deepEqual(starts, [host]);
    const overlapping = effects.install(current, host, silenceable(palsying), effectInitial);
    assert.deepEqual(starts, [host]);
    current = advance(effects.remove(overlapping.state, overlapping.value), 15);
    effects.install(current, host, palsying, effectInitial);
    assert.deepEqual(starts, [host, host]);
});

test("ordinary resistance samples a fixed decay period, changes only at the next successful layer drop", () => {
    const { state, host } = setup();
    const low = effects.install(state, host, resistance(0.5), effectInitial);
    let work = burst(low.state, host);
    assert.equal(layers(work, host), 3);
    work = advance(work, 60);
    const high = effects.install(work, host, resistance(0.75), effectInitial);
    work = advance(high.state, 149);
    assert.equal(layers(work, host), 3);
    work = advance(work, 150);
    assert.equal(layers(work, host), 2);
    assert.equal(isPalsying(work, host), false);
    work = advance(work, 224);
    assert.equal(layers(work, host), 2);
    work = advance(work, 225);
    assert.equal(layers(work, host), 1);
    work = advance(work, 300);
    assert.equal(layers(work, host), 0);
});

test("loss is checked only on the sampled expiry; no resistance means no natural drop, reacquisition starts a new timer", () => {
    const { state, host } = setup();
    const first = effects.install(state, host, resistance(0.5), effectInitial);
    let work = burst(first.state, host);
    work = advance(work, 60);
    work = effects.remove(work, first.value);
    work = advance(work, 90);
    const second = effects.install(work, host, resistance(0.25), effectInitial);
    work = advance(second.state, 150);
    assert.equal(layers(work, host), 2); // temporary loss did not restart the original 5 s
    work = effects.remove(work, second.value);
    work = advance(work, 375); // following sampled 7.5 s period expires with no resistance
    assert.equal(layers(work, host), 2);
    work = advance(work, 500);
    assert.equal(layers(work, host), 2);
    work = effects.install(work, host, resistance(0.5), effectInitial).state;
    work = advance(work, 799);
    assert.equal(layers(work, host), 2);
    work = advance(work, 800); // ordinary START samples the previous (zero) effective ratio
    assert.equal(layers(work, host), 1);
});

test("a zero ordinary provider counts as presence; zero or unrelated specialist providers do not", () => {
    const { state, host } = setup();
    const unrelated = effects.install(state, host, abnormalResistance(palsying, 0.75), effectInitial);
    const zero = effects.install(unrelated.state, host, abnormalResistance(paralysisMechanism, 0), effectInitial);
    const ordinary = effects.install(zero.state, host, resistance(0), effectInitial);
    const inactive = effects.setEnabled(ordinary.state, ordinary.value, false);
    let work = advance(burst(inactive, host), 600);
    assert.equal(layers(work, host), 3);
    work = effects.setEnabled(work, ordinary.value, true);
    work = advance(work, 899);
    assert.equal(layers(work, host), 3);
    work = advance(work, 900);
    assert.equal(layers(work, host), 2);
});

test("specialist resistance alone starts decay and reapplication replenishes charges without restarting the timer", () => {
    const { state, host } = setup();
    const provider = effects.install(state, host, abnormalResistance(paralysisMechanism, 0.4), effectInitial);
    let work = burst(provider.state, host);
    const original = effects.ref(paralysis(work, host));
    work = advance(work, 180);
    assert.equal(layers(work, host), 2); // six seconds after applying three layers
    work = advance(work, 300); // burst recovery is finished
    const next = burst(work, host);
    assert.equal(layers(next, host), 3);
    assert.equal(effects.ref(paralysis(next, host)), original);
    work = advance(next, 359);
    assert.equal(layers(work, host), 3);
    work = advance(work, 360);
    assert.equal(layers(work, host), 2); // old clock survived reapplication
});

test("joint resistance clamps paralysis decay to at least one Tick, while attack consumption still shakes for fifteen Ticks", () => {
    const { state, host } = setup();
    const ordinary = effects.install(state, host, resistance(0.99), effectInitial);
    const specific = effects.install(ordinary.state, host, abnormalResistance(paralysisMechanism, 0.99), effectInitial);
    let work = burst(effects.install(specific.state, host, stunAnti, effectInitial).state, host);
    work = advance(work, 2);
    assert.equal(layers(work, host), 1);
    assert.equal(isPalsying(work, host), false);
    const started = actions.start(work, actions.ref(host.get(work).action.actions.get(action)));
    const interrupted = dispatchReleaseAttempt(started.state, started.value);
    assert.equal(started.value.get(interrupted), undefined);
    assert.equal(layers(interrupted, host), 0);
    assert.equal(isPalsying(interrupted, host), true);
    work = effects.install(interrupted, host, stunAnti, effectInitial).state;
    work = advance(work, 16);
    assert.equal(isPalsying(work, host), true);
    work = advance(work, 17);
    assert.equal(isPalsying(work, host), false);
});

test("later specialist ENABLED samples the newly active specialist ratio, unlike ordinary START", () => {
    const { state, host } = setup();
    let work = advance(burst(state, host), 15);
    const first = effects.install(work, host, abnormalResistance(paralysisMechanism, 0.5), effectInitial);
    work = advance(first.state, 164);
    assert.equal(layers(work, host), 3);
    work = advance(work, 165);
    assert.equal(layers(work, host), 2);
});

test("incremental paralysis shares one stack and each cap reduction or rejected layer notifies once", () => {
    const { state, host } = setup();
    const seen = [];
    let work = units.update(state, host, units.setHook(paralysisOverflow, {
        id: "observe-overflow", priority: 0,
        invoke(current, target) {
            assert.equal(target, host);
            seen.push(layers(current, host));
            return { state: current, value: undefined };
        },
    }));
    work = burst(applyParalysis(work, host, 1), host);
    assert.equal(layers(work, host), 3);
    assert.deepEqual(seen, [3]);

    const strict = effects.install(work, host, paralysisLimit(1), effectInitial);
    assert.deepEqual(seen, [3, 1, 1]);
    const loose = effects.install(strict.state, host, paralysisLimit(2), effectInitial);
    work = applyParalysis(loose.state, host, 1);
    assert.equal(layers(work, host), 1);
    work = effects.remove(work, strict.value);
    assert.equal(layers(work, host), 1);
    assert.equal(layers(applyParalysis(work, host, 2), host), 2);
});

test("each overflow callback observes the committed cap and can change the next layer's admission", () => {
    const { state, host } = setup();
    const initial = applyParalysis(state, host, 3);
    const limit = effects.install(initial, host, paralysisLimit(2), effectInitial);
    const hooks = units.update(limit.state, host, units.setHook(paralysisOverflow, {
        id: "remove-cap", priority: 0,
        invoke(current, target) {
            assert.equal(layers(current, target), 2);
            return { state: effects.remove(current, limit.value), value: undefined };
        },
    }));
    assert.equal(layers(applyParalysis(hooks, host, 2), host), 3);
});

test("ordinary immunity masks directly granted layers until it ends", () => {
    const { state, host } = setup();
    const immune = effects.install(state, host, paralysisImmunity, effectInitial);
    const work = applyParalysis(immune.state, host, 1);
    assert.equal(layers(work, host), 1);
    assert.equal(isParalyzed(work, host), false);
    assert.equal(isParalyzed(effects.remove(work, immune.value), host), true);
});

test("only the winning retention rolls once, before tremor interrupts and triggers are published", () => {
    const { state, host } = setup();
    const events = [];
    let work = applyParalysis(state, host, 2);
    for (const [key, id] of [[palsyingStarted, "edge"], [paralysisTriggered, "trigger"]]) {
        work = units.update(work, host, units.setHook(key, {
            id, priority: 0,
            invoke(current, target) {
                assert.equal(target, host);
                events.push([id, layers(current, host), current.execution.rngState]);
                return { state: triggerParalysis(current, host), value: undefined };
            },
        }));
    }
    const weak = effects.install(work, host, paralysisRetention(0), effectInitial);
    const strong = effects.install(weak.state, host, paralysisRetention(1), effectInitial);
    const once = rng.next(strong.state).state;
    const twice = rng.next(once).state;
    work = triggerParalysis(strong.state, host);
    assert.equal(layers(work, host), 2);
    assert.equal(work.execution.rngState, once.execution.rngState);
    work = effects.setGroupPriority(work, weak.value, 2);
    work = triggerParalysis(work, host);
    assert.equal(layers(work, host), 1);
    assert.deepEqual(events, [
        ["edge", 2, once.execution.rngState],
        ["trigger", 2, once.execution.rngState],
        ["trigger", 1, twice.execution.rngState],
    ]);
});

test("paralysis consumes a layer without rolling before the winning retention component activates", () => {
    const { state, host } = setup();
    const previous = effects.install(applyParalysis(state, host, 1), host, paralysisRetention(1), effectInitial);
    const work = effects.setGroupPriority(previous.state, previous.value, -1);
    const parent = effects.composeEffect({
        id: "test/retention", group: null, initialize: () => ({}),
        onEnable: current => triggerParalysis(current, host),
    }, [paralysisRetention(0)]);
    const result = effects.install(work, host, parent, effectInitial);
    assert.equal(layers(result.state, host), 0);
    assert.equal(result.state.execution.rngState, work.execution.rngState);
});

test("decay ignores retention and emits neither a trigger nor a tremor", () => {
    const { state, host } = setup();
    let work = effects.install(state, host, resistance(1), effectInitial).state;
    work = effects.install(work, host, paralysisRetention(1), effectInitial).state;
    work = units.update(work, host, units.setHook(paralysisTriggered, {
        id: "unexpected", priority: 0, invoke() { assert.fail("natural decay triggered paralysis"); },
    }));
    work = advance(applyParalysis(work, host, 1), 1);
    assert.equal(layers(work, host), 0);
    assert.equal(isPalsying(work, host), false);
    assert.equal(work.execution.rngState, state.execution.rngState);
});

test("a host lost on the tremor edge cannot publish a paralysis trigger", () => {
    const { state, host } = setup();
    let work = units.update(state, host, units.setHook(paralysisTriggered, {
        id: "unexpected", priority: 0, invoke() { assert.fail("unexpected trigger"); },
    }));
    work = units.update(work, host, units.setHook(palsyingStarted, {
        id: "leave", priority: 0,
        invoke: (current, target) => ({ state: units.remove(current, target, { reason: "SCRIPT" }), value: undefined }),
    }));
    work = triggerParalysis(applyParalysis(work, host, 1), host);
    assert.equal(host.get(work), undefined);
});
