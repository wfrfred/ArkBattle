// Contract: [action](../../../../../docs/architecture/action.md).
import { Hooks } from "../../../dist/core/hook.js";
import test from "node:test";
import assert from "node:assert/strict";
import { battle } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";
import { roundHit } from "../../../dist/content/common/actions/attack.js";
import { step } from "../../../dist/core/battle/index.js";
import * as units from "../../../dist/core/unit/index.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../dist/core/unit/capability/skill/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import { spareAmmo } from "../../../dist/core/effects/skill.js";
import { next } from "../../../dist/core/battle/rng.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import { setHitRateContribution } from "../../../dist/core/unit/capability/offense/index.js";
import { create as createSkillAttack } from "../../../dist/content/common/actions/ammo.js";
import { attribute, vitality } from "../../helpers/attribute.js";
import { effectInitial } from "../../helpers/effect.js";

const immediate = {
    type: "FIXED",
    durationTicks: 0,
    triggers: [{ type: "RELEASE", offsetTicks: 0 }],
};

function prepare(state, source) {
    return { state, value: { timing: immediate, targets: [source], hitType: null } };
}

function ammoHost(attack, hooks = Hooks.empty(), amount = 1) {
    return spawn(battle([], { rngState: 0 }), {
        id: "operator", vitality: vitality(), offense: { attack: attribute(100) }, hooks,
        action: {
            speed: attribute(100), interval: attribute(1), engagementAttack: null,
            definitions: [attack], select: state => ({ state, value: [] }),
        },
        skill: { definition: {
            id: "ammo", sp: null, initialize: state => ({ state, value: {} }),
            activation: {
                trigger: "MANUAL", startup: null, ignoreRestrictions: [], requirement: 0, cost: 0,
                initialize: () => ({ state: {}, duration: { type: "AMMO", amount } }),
            },
        } },
    }, [1, 1]);
}

test("after-output consumption cannot spend a replacement activation's ammunition", () => {
    const program = {
        id: "ammo",
        sp: { initial: 2, capacity: 2, recovery: { type: "NONE" }, recoverySpeed: attribute(0), recoveryMultiplier: attribute(1) },
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL", startup: null, ignoreRestrictions: [],
            requirement: 1,
            cost: 1,
            initialize: (_state, _source, self) => ({
                state: { charged: self.sp.value === 2 },
                duration: { type: "AMMO", amount: self.sp.value === 2 ? 20 : 8 },
            }),
        },
    };
    const attack = createSkillAttack({
        id: "last-shot", normalAttack: true, ammoPerAction: 1, spareable: false, consumeAt: "AFTER_OUTPUT", checkAt: "AFTER_OUTPUT", applyWay: "NONE",
        period: { type: "FIXED", ticks: 1 },
        prepare,
        output: state => state,
        afterOutput(state, source) {
            const activation = source.get(state).skill.activation;
            if (activation.duration.remaining > 0) {
                return state;
            }
            state = skills.check(state, skills.ref(activation));
            return skills.activate(state, skills.ref(source.get(state).skill), null).state;
        },
    });
    const definition = {
        id: "operator",
        hooks: Hooks.empty(),
        vitality: vitality(),
        action: {
            speed: attribute(100), interval: attribute(1), engagementAttack: null, definitions: [attack],
            select: state => ({ state, value: [] }),
        },
        skill: { definition: program },
    };
    const { state: initial, ref: source } = spawn(battle(), definition, [1, 1]);
    const first = skills.activate(initial, skills.ref(source.get(initial).skill), null);
    let state = skills.consume(first.state, first.value, 20).state;
    const fired = actions.start(state, actions.ref(source.get(state).action.actions.get(attack)));
    state = step(fired.state, []);
    assert.equal(first.value.get(state), undefined);
    assert.equal(source.get(state).skill.activation.duration.remaining, 8);
});

test("release consumption precedes notification and output, and exhaustion settles even on interruption", () => {
    for (const interrupt of [false, true]) {
        const observed = [];
        let execution;
        const attack = createSkillAttack({
            id: "last-shot", normalAttack: true, ammoPerAction: 1, spareable: false, consumeAt: "RELEASE", checkAt: "AFTER_OUTPUT", applyWay: "NONE",
            period: { type: "FIXED", ticks: 1 },
            prepare,
            output(state, source) {
                observed.push(["output", source.get(state).skill.activation.duration.remaining]);
                return state;
            },
        });
        const hooks = Hooks.empty()
            .set(skills.ammoConsumed, {
                id: "observe-consume", priority: 0,
                invoke(state, { event }) {
                    observed.push(["consume", event.current.remaining]);
                    return { state: interrupt ? actions.cancel(state, execution, "INTERRUPTED") : state, value: undefined };
                },
            })
            .set(actions.released, {
                id: "observe-release", priority: 0,
                invoke(state, { source }) {
                    observed.push(["released", source.get(state).skill.activation.duration.remaining]);
                    return { state, value: undefined };
                },
            });
        const { state: initial, ref: source } = ammoHost(attack, hooks);
        const activated = skills.activate(initial, skills.ref(source.get(initial).skill), null);
        const fired = actions.start(activated.state, actions.ref(source.get(activated.state).action.actions.get(attack)));
        execution = fired.value;
        const state = step(fired.state, []);
        const expected = [["consume", 0]];
        if (!interrupt) expected.push(["released", 0], ["output", 0]);
        assert.deepEqual(observed, expected);
        assert.equal(activated.value.get(state), undefined);
    }
});

test("after-output consumption captures the activation after preparation and checks exhaustion", () => {
    const observed = [];
    let replacement;
    const attack = createSkillAttack({
        id: "prepared-shot", normalAttack: true, ammoPerAction: 1, spareable: false,
        consumeAt: "AFTER_OUTPUT", checkAt: "AFTER_OUTPUT", applyWay: "NONE",
        period: { type: "FIXED", ticks: 1 },
        prepare(state, source) {
            state = skills.finish(state, skills.ref(source.get(state).skill.activation));
            const activated = skills.activate(state, skills.ref(source.get(state).skill), null);
            replacement = activated.value;
            return prepare(activated.state, source);
        },
        output(state, source) {
            observed.push(["output", source.get(state).skill.activation.duration.remaining]);
            return state;
        },
        afterOutput(state, source) {
            observed.push(["afterOutput", source.get(state).skill.activation.duration.remaining]);
            return state;
        },
    });
    const hooks = Hooks.empty().set(skills.ammoConsumed, {
        id: "observe-consume", priority: 0,
        invoke(state, { event }) {
            observed.push(["consume", event.current.remaining]);
            assert.equal(event.ref, replacement);
            return { state, value: undefined };
        },
    });
    const { state: initial, ref: source } = ammoHost(attack, hooks);
    const activated = skills.activate(initial, skills.ref(source.get(initial).skill), null);
    const action = actions.ref(source.get(activated.state).action.actions.get(attack));
    const fired = actions.start(activated.state, action);
    assert.notEqual(replacement, activated.value);
    const state = step(fired.state, []);
    assert.deepEqual(observed, [["output", 1], ["afterOutput", 1], ["consume", 0]]);
    assert.equal(replacement.get(state), undefined);
});

test("action-end exhaustion preserves the tail and settles on completion or cancellation", () => {
    for (const cancelled of [false, true]) {
        const attack = createSkillAttack({
            id: "last-shot", normalAttack: true, ammoPerAction: 1, spareable: false,
            consumeAt: "AFTER_OUTPUT", checkAt: "ACTION_END", applyWay: "NONE",
            period: { type: "FIXED", ticks: 4 },
            prepare: (state, source) => ({
                state, value: { timing: { ...immediate, durationTicks: 3 }, targets: [source], hitType: null },
            }),
            output: state => state,
        });
        const { state: initial, ref: source } = ammoHost(attack);
        const activated = skills.activate(initial, skills.ref(source.get(initial).skill), null);
        const fired = actions.start(activated.state, actions.ref(source.get(activated.state).action.actions.get(attack)));
        let state = actions.advance(fired.state, fired.value);
        assert.equal(activated.value.get(state).duration.remaining, 0);
        assert.notEqual(fired.value.get(state), undefined);

        state = cancelled
            ? actions.cancel(state, fired.value, "INTERRUPTED")
            : actions.advance({ ...state, tick: state.tick + 3 }, fired.value);
        assert.equal(fired.value.get(state), undefined);
        assert.equal(activated.value.get(state), undefined);
    }
});

function spareShot(probability, overrides = {}) {
    const consumed = [];
    const hits = [];
    const attack = createSkillAttack({
        id: "shot", normalAttack: true, ammoPerAction: 1, spareable: true,
        consumeAt: "RELEASE", checkAt: "AFTER_OUTPUT", applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        prepare: (state, source) => ({ state, value: { timing: immediate, targets: [source], hitType: "PHYSICAL" } }),
        output(state, _source, self) {
            hits.push(roundHit(self.state.round));
            return state;
        },
        ...overrides,
    });
    const hooks = Hooks.empty().set(skills.ammoConsumed, {
        id: "observe-consume", priority: 0,
        invoke(state, { event }) {
            consumed.push([event.requested, event.amount, event.current.remaining]);
            return { state, value: undefined };
        },
    });
    const { state: initial, ref: source } = ammoHost(attack, hooks, 3);
    const skill = skills.ref(source.get(initial).skill);
    const activation = skills.activate(initial, skill, null);
    const effect = effects.install(activation.state, source, spareAmmo(probability), effectInitial);
    const action = actions.ref(source.get(effect.state).action.actions.get(attack));
    return { state: effect.state, provider: effect.value, source, activation: activation.value, action, consumed, hits };
}

test("spare decisions are sampled synchronously after the hit and remain bound to that execution", () => {
    const fixture = spareShot(0.1, { consumeAt: "AFTER_OUTPUT" });
    const { source, provider, action, consumed, hits } = fixture;
    const initial = units.update(fixture.state, source, setHitRateContribution("PHYSICAL", {
        id: "partial-hit", group: null, value: [modifier({ finalScaler: 0.2 })],
    }));
    // Seed 0 first yields ~0.266, then ~0.00033: hit fails, spare succeeds.
    const first = actions.start(initial, action);
    assert.equal(first.state.execution.rngState, next(next(initial).state).state.execution.rngState);
    let state = effects.remove(first.state, provider);
    state = actions.advance(state, first.value);
    assert.deepEqual(hits, ["HIT_FAILED"]);
    assert.deepEqual(consumed, [[1, 0, 3]]);

    const second = actions.start(state, action);
    assert.equal(second.state.execution.rngState, next(state).state.execution.rngState);
    state = actions.advance(second.state, second.value);
    assert.deepEqual(consumed.at(-1), [1, 1, 2]);

    state = effects.install(state, source, spareAmmo(0.1), effectInitial).state;
    const third = actions.start(state, action);
    actions.advance(third.state, third.value);
    assert.deepEqual(consumed.at(-1), [1, 1, 1]);
});

test("certain spare outcomes and explicit ineligibility do not draw; cancellation before RELEASE does not notify", () => {
    const fixture = spareShot(1);
    const { activation, provider, action, consumed, source } = fixture;
    const cancelled = actions.start(fixture.state, action);
    let state = actions.cancel(cancelled.state, cancelled.value, "INTERRUPTED");
    assert.deepEqual(consumed, []);
    assert.equal(activation.get(state).duration.remaining, 3);

    const free = actions.start(state, action);
    assert.equal(free.state.execution.rngState, 0);
    state = actions.advance(free.state, free.value);
    assert.deepEqual(consumed, [[1, 0, 3]]);
    state = effects.remove(state, provider);
    state = effects.install(state, source, spareAmmo(0), effectInitial).state;
    const paid = actions.start(state, action);
    state = actions.advance(paid.state, paid.value);
    assert.equal(state.execution.rngState, 0);
    assert.deepEqual(consumed.at(-1), [1, 1, 2]);

    const excluded = spareShot(0.5, { spareable: false });
    const started = actions.start(excluded.state, excluded.action);
    state = actions.advance(started.state, started.value);
    assert.equal(state.execution.rngState, 0);
    assert.deepEqual(excluded.consumed, [[1, 1, 2]]);

    const inactive = spareShot(0.5);
    state = skills.finish(inactive.state, inactive.activation);
    const withoutAmmo = actions.start(state, inactive.action);
    state = actions.advance(withoutAmmo.state, withoutAmmo.value);
    assert.equal(state.execution.rngState, 0);
    assert.deepEqual(inactive.consumed, []);
});

test("a reentrant replacement of the captured activation cannot receive an old spare decision", () => {
    let replacement;
    const fixture = spareShot(1, {
        onStart(state, source) {
            const activation = skills.ref(source.get(state).skill.activation);
            state = skills.finish(state, activation);
            const activated = skills.activate(state, skills.ref(source.get(state).skill), null);
            replacement = activated.value;
            return activated.state;
        },
    });
    const first = actions.start(fixture.state, fixture.action);
    const state = actions.advance(first.state, first.value);
    assert.equal(fixture.activation.get(state), undefined);
    assert.equal(replacement.get(state).duration.remaining, 3);
    assert.deepEqual(fixture.consumed, []);
});
