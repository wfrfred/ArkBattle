// Contract: Effect compositions and independent derived scopes, status resistance.
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../../helpers/battle.js";
import { effectInitial } from "../../helpers/effect.js";
import { actionCapability } from "../../helpers/actions.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as units from "../../../dist/core/unit/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import { coldForEnemy, coldForAlly, frozenForEnemy, frozenForAlly, applyColdForEnemy, applyColdForAlly, resistance, abnormalResistance, coldImmunity, frozenAnti, resistablePurification } from "../../../dist/core/effects/abnormal/index.js";

function fixture() {
    const state = battle([{
        definition: { id: "controlled", hooks: Hooks.empty() },
        hooks: Hooks.empty(), position: [1, 1], initial: {},
    }]);
    return { state, host: units.ref(get(state, 0)) };
}

function advance(state) {
    return effects.advance({ ...state, tick: state.tick + 1 });
}

function instances(state, host, definition) {
    return effects.forHost(state, host).filter(effect => effect.definition === definition).toArray();
}

function resistances(state, host) {
    for (const provider of [
        resistance(0.5),
        abnormalResistance([coldForEnemy, coldForAlly], 0.5),
        abnormalResistance([frozenForEnemy, frozenForAlly], 0.75),
    ]) {
        state = effects.install(state, host, provider, effectInitial).state;
    }
    return state;
}

test("paired Cold parents keep their own specialist-adjusted clocks; their derived freezes follow individual scopes", () => {
    const { state, host } = fixture();
    let current = resistances(state, host);
    current = applyColdForEnemy(current, host, null, 8);
    current = applyColdForEnemy(current, host, null, 12);
    assert.equal(instances(current, host, coldForEnemy).length, 2);
    assert.equal(instances(current, host, frozenForEnemy).length, 2);
    assert.ok(instances(current, host, frozenForEnemy).every(effect =>
        effect.componentOf === null && effect.resistable && effect.expiration.type === "INFINITE"));
    current = effects.install(current, host, coldImmunity, effectInitial).state;
    current = advance(current);
    assert.deepEqual(instances(current, host, coldForEnemy).map(effect => effect.expiration.remaining), [4, 8]);
    assert.equal(instances(current, host, frozenForEnemy).length, 2);
    current = advance(current);
    assert.equal(instances(current, host, coldForEnemy).length, 1);
    assert.equal(instances(current, host, frozenForEnemy).length, 1);
    current = advance(current);
    assert.equal(instances(current, host, coldForEnemy).length, 0);
    assert.equal(instances(current, host, frozenForEnemy).length, 0);
});

test("independently applied replacement Freeze uses its own specialized resistance dimension", () => {
    const { state, host } = fixture();
    let current = resistances(state, host);
    current = applyColdForAlly(current, host, null, 20);
    current = applyColdForAlly(current, host, null, 20);
    assert.equal(instances(current, host, coldForAlly).length, 0);
    const [frozen] = instances(current, host, frozenForAlly);
    assert.equal(frozen.expiration.remaining, 20);
    current = advance(current);
    assert.equal(effects.ref(frozen).get(current).expiration.remaining, 12);
});

test("specific Anti targets derived freezes independently; general purification removes all resistable roots without deleting providers", () => {
    const { state, host } = fixture();
    let current = resistances(state, host);
    current = applyColdForEnemy(current, host, null, 20);
    current = applyColdForEnemy(current, host, null, 20);
    const anti = effects.install(current, host, frozenAnti, effectInitial);
    assert.equal(instances(anti.state, host, frozenForEnemy).length, 0);
    assert.equal(instances(anti.state, host, coldForEnemy).length, 2);
    current = effects.install(anti.state, host, resistablePurification, {
        ...effectInitial,
        expiration: { type: "DURATION", duration: 0, remaining: 0, rate: [] },
    }).state;
    assert.equal(instances(current, host, coldForEnemy).length, 0);
    assert.equal(instances(current, host, frozenForEnemy).length, 0);
    assert.equal(anti.value.get(current).lifecycle, "ACTIVE");
    assert.equal(current.effects.size, 4);
});

test("Derived freeze construction rechecks its Cold scope after a reentrant interruption disables the parent", () => {
    let parent;
    const action = {
        id: "test-action", normalAttack: false, tags: [], applyWay: "NONE", period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: state => state,
        onEnd: state => effects.setEnabled(state, parent, false),
    };
    const state = battle([{
        definition: { id: "controlled", hooks: Hooks.empty(), action: actionCapability(action) },
        hooks: Hooks.empty(), position: [1, 1], initial: {},
    }]);
    const host = units.ref(get(state, 0));
    let current = applyColdForEnemy(state, host, null, 10);
    parent = effects.ref(instances(current, host, coldForEnemy)[0]);
    current = actions.start(current, actions.ref(host.get(current).action.actions.get(action))).state;
    current = applyColdForEnemy(current, host, null, 10);
    const root = parent.get(current);
    assert.equal(root.lifecycle, "INACTIVE");
    assert.equal(root.state.derivedFreeze.get(current).lifecycle, "INACTIVE");
    assert.equal(instances(current, host, frozenForEnemy).filter(e => e.lifecycle === "ACTIVE").length, 1);
    current = effects.setEnabled(current, parent, true);
    assert.equal(root.state.derivedFreeze.get(current).lifecycle, "ACTIVE");
});

test("a reentrant third Cold cannot steal an already accepted pair's second trigger", () => {
    const action = {
        id: "test-action", normalAttack: false, tags: [], applyWay: "NONE", period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: state => state,
        onEnd: (state, host) => applyColdForEnemy(state, host, null, 20),
    };
    const state = battle([{
        definition: { id: "controlled", hooks: Hooks.empty(), action: actionCapability(action) },
        hooks: Hooks.empty(), position: [1, 1], initial: {},
    }]);
    const host = units.ref(get(state, 0));
    let current = applyColdForEnemy(state, host, null, 10);
    current = actions.start(current, actions.ref(host.get(current).action.actions.get(action))).state;
    current = applyColdForEnemy(current, host, null, 10);
    const parents = instances(current, host, coldForEnemy);
    assert.equal(parents.length, 3);
    assert.deepEqual(parents.map(effect => effect.state.triggered), [true, true, false]);
    assert.equal(instances(current, host, frozenForEnemy).length, 2);
    current = applyColdForEnemy(current, host, null, 20);
    assert.equal(instances(current, host, frozenForEnemy).length, 4);
});
