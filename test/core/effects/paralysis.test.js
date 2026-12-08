// Contract: [Elemental](../../../docs/architecture/elemental.md).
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
import { paralysisMechanism, palsying, palsyingStarted, palsyingImmunity, acquired, resistance, abnormalResistance, paralysisExemptAction, stunAnti } from "../../../dist/core/effects/abnormal/index.js";
import { beforeRelease, dispatchBeforeRelease } from "../../../dist/core/unit/capability/action/release.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import * as epDamage from "../../../dist/core/battle/resource/ep/damage/index.js";

const action = {
    id: "test-action", normalAttack: false, applyWay: "NONE", period: { type: "FIXED", ticks: 0 },
    initialize: state => ({ state, value: {} }),
    prepare: state => ({ state, value: {} }),
    onTick: state => state,
};

function setup(definitions = [action]) {
    const state = battle([{
        hooks: Hooks.empty(), initial: {}, position: [1, 1],
        definition: {
            id: "receiver", hooks: Hooks.empty(),
            action: actionCapability(...definitions),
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
    return epDamage.applyDamage(request, epDamage.calculateDamage(state, request, null), null).state;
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
const layers = (state, host) => paralysis(state, host) === undefined ? 0 : 3 - paralysis(state, host).state.used;
const shaking = (state, host) => effects.forHost(state, host).some(effect => effect.definition === palsying);
const registered = (state, host) => host.get(state).hooks.get(beforeRelease).length;

test("a paralysis-exempt release preserves layers and does not shake, while a subsequent ordinary release consumes one", () => {
    const exempt = paralysisExemptAction({ ...action, id: "exempt" });
    const { state, host } = setup([action, exempt]);
    let current = burst(state, host);
    const start = (state, definition) => actions.start(state, actions.ref(host.get(state).action.actions.get(definition)));
    const exemptRound = start(current, exempt);
    const permitted = dispatchBeforeRelease(exemptRound.state, exemptRound.value);
    assert.deepEqual(permitted.value, { type: "CONTINUE" });
    assert.equal(exemptRound.value.get(permitted.state).lifecycle, "ACTIVE");
    assert.equal(layers(permitted.state, host), 3);
    assert.equal(shaking(permitted.state, host), false);
    current = actions.finish(permitted.state, exemptRound.value);
    const ordinaryRound = start(current, action);
    const interrupted = dispatchBeforeRelease(ordinaryRound.state, ordinaryRound.value);
    assert.deepEqual(interrupted.value, { type: "INTERRUPT", recoveryTicks: 15 });
    assert.equal(layers(interrupted.state, host), 2);
    assert.equal(shaking(interrupted.state, host), true);
});

test("palsyingStarted observes effective tremor edges rather than charge consumption or overlapping instances", () => {
    const { state, host } = setup();
    const starts = [];
    let current = units.update(state, host, units.setHook(palsyingStarted, {
        id: "observe-tremor", priority: 0,
        invoke(state, target) {
            starts.push(target);
            return { state, value: undefined };
        },
    }));
    const immune = effects.install(current, host, palsyingImmunity, effectInitial);
    current = burst(immune.state, host);
    const execution = actions.start(current, actions.ref(host.get(current).action.actions.get(action)));
    current = dispatchBeforeRelease(execution.state, execution.value).state;
    assert.deepEqual(starts, []);

    current = effects.remove(current, immune.value);
    assert.deepEqual(starts, [host]);
    const overlapping = effects.install(current, host, palsying, effectInitial);
    assert.deepEqual(starts, [host]);
    current = advance(overlapping.state, 15);
    current = effects.remove(current, overlapping.value);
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
    assert.equal(shaking(work, host), false);
    assert.equal(work.events.some(event => event.type === "ACTION_CANCELLED"), false);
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
    assert.equal(paralysis(work, host).state.decayAt, null);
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
    assert.equal(shaking(work, host), false);
    const started = actions.start(work, actions.ref(host.get(work).action.actions.get(action)));
    const interrupted = dispatchBeforeRelease(started.state, started.value);
    assert.deepEqual(interrupted.value, { type: "INTERRUPT", recoveryTicks: 15 });
    assert.equal(layers(interrupted.state, host), 0);
    assert.equal(registered(interrupted.state, host), 0);
    assert.equal(host.get(interrupted.state).hooks.get(acquired).length, 0);
    assert.equal(shaking(interrupted.state, host), true);
    work = effects.install(interrupted.state, host, stunAnti, effectInitial).state;
    work = advance(work, 16);
    assert.equal(shaking(work, host), true);
    work = advance(work, 17);
    assert.equal(shaking(work, host), false);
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
