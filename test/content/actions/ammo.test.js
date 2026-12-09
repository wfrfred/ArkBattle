// Contract: [action](../../../docs/architecture/action.md).
import { Hooks } from "../../../dist/core/hook.js";
import test from "node:test";
import assert from "node:assert/strict";
import { battle, get } from "../../helpers/battle.js";
import { step } from "../../../dist/core/battle/index.js";
import * as units from "../../../dist/core/unit/index.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../dist/core/unit/capability/skill/index.js";
import { create as createSkillAttack } from "../../../dist/content/common/actions/ammo.js";
import { attribute, vitality } from "../../helpers/attribute.js";

const immediate = {
    type: "FIXED",
    durationTicks: 0,
    triggers: [{ type: "RELEASE", offsetTicks: 0 }],
};

function prepare(state, source) {
    return { state, value: { timing: immediate, targets: [source], hitType: null } };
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
        id: "last-shot", normalAttack: true, ammoPerAction: 1, consumeAt: "AFTER_OUTPUT", checkAt: "AFTER_OUTPUT", applyWay: "NONE",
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
    let state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const source = units.ref(get(state, 0));
    const first = skills.activate(state, skills.ref(source.get(state).skill), null);
    state = skills.consume(first.state, first.value, 20).state;
    const fired = actions.start(state, actions.ref(source.get(state).action.actions.get(attack)));
    state = step(fired.state, []);
    assert.equal(first.value.get(state), undefined);
    assert.equal(get(state, 0).skill.activation.duration.remaining, 8);
    const nextShot = actions.start(state, actions.ref(source.get(state).action.actions.get(attack)));
    state = step(nextShot.state, []);
    assert.equal(get(state, 0).skill.activation.duration.remaining, 7);
});

test("release consumption precedes notification and output, and exhaustion settles even on interruption", () => {
    for (const interruption of [null, "consume", "released", "output"]) {
        const observed = [];
        let execution;
        const attack = createSkillAttack({
            id: "last-shot", normalAttack: true, ammoPerAction: 1, consumeAt: "RELEASE", checkAt: "AFTER_OUTPUT", applyWay: "NONE",
            period: { type: "FIXED", ticks: 1 },
            prepare,
            output(state, source) {
                observed.push(["output", source.get(state).skill.activation.duration.remaining]);
                return interruption === "output" ? actions.cancel(state, execution, "INTERRUPTED") : state;
            },
        });
        const definition = {
            id: "operator",
            vitality: vitality(),
            hooks: Hooks.empty()
                .set(skills.ammoConsumed, {
                    id: "observe-consume", priority: 0,
                    invoke(state, { event }) {
                        observed.push(["consume", event.current.remaining]);
                        return { state: interruption === "consume" ? actions.cancel(state, execution, "INTERRUPTED") : state, value: undefined };
                    },
                })
                .set(actions.released, {
                    id: "observe-release", priority: 0,
                    invoke(state, { source, execution }) {
                        observed.push(["released", source.get(state).skill.activation.duration.remaining]);
                        return { state: interruption === "released" ? actions.cancel(state, execution, "INTERRUPTED") : state, value: undefined };
                    },
                }),
            action: { speed: attribute(100), interval: attribute(1), engagementAttack: null, definitions: [attack], select: state => ({ state, value: [] }) },
            skill: { definition: {
                id: "ammo", sp: null, initialize: state => ({ state, value: {} }),
                activation: {
                    trigger: "MANUAL", startup: null, ignoreRestrictions: [], requirement: 0, cost: 0,
                    initialize: () => ({ state: {}, duration: { type: "AMMO", amount: 1 } }),
                },
            } },
        };
        let state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
        const source = units.ref(get(state, 0));
        const activated = skills.activate(state, skills.ref(source.get(state).skill), null);
        const fired = actions.start(activated.state, actions.ref(source.get(activated.state).action.actions.get(attack)));
        execution = fired.value;
        state = step(fired.state, []);
        const expected = [["consume", 0]];
        if (interruption !== "consume") expected.push(["released", 0]);
        if (interruption === null || interruption === "output") expected.push(["output", 0]);
        assert.deepEqual(observed, expected);
        assert.equal(activated.value.get(state), undefined);
    }
});

test("after-output consumption captures the activation after preparation and checks exhaustion", () => {
    const observed = [];
    let replacement;
    const attack = createSkillAttack({
        id: "prepared-shot", normalAttack: true, ammoPerAction: 1,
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
    const definition = {
        id: "operator", vitality: vitality(),
        hooks: Hooks.empty().set(skills.ammoConsumed, {
            id: "observe-consume", priority: 0,
            invoke(state, { event }) {
                observed.push(["consume", event.current.remaining]);
                assert.equal(event.ref, replacement);
                return { state, value: undefined };
            },
        }),
        action: { speed: attribute(100), interval: attribute(1), engagementAttack: null, definitions: [attack], select: state => ({ state, value: [] }) },
        skill: { definition: {
            id: "ammo", sp: null, initialize: state => ({ state, value: {} }),
            activation: {
                trigger: "MANUAL", startup: null, ignoreRestrictions: [], requirement: 0, cost: 0,
                initialize: () => ({ state: {}, duration: { type: "AMMO", amount: 1 } }),
            },
        } },
    };
    const initial = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const source = units.ref(get(initial, 0));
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
            id: "last-shot", normalAttack: true, ammoPerAction: 1,
            consumeAt: "AFTER_OUTPUT", checkAt: "ACTION_END", applyWay: "NONE",
            period: { type: "FIXED", ticks: 4 },
            prepare: (state, source) => ({
                state, value: { timing: { ...immediate, durationTicks: 3 }, targets: [source], hitType: null },
            }),
            output: state => state,
        });
        const definition = {
            id: "operator", vitality: vitality(), hooks: Hooks.empty(),
            action: { speed: attribute(100), interval: attribute(1), engagementAttack: null, definitions: [attack], select: state => ({ state, value: [] }) },
            skill: { definition: {
                id: "ammo", sp: null, initialize: state => ({ state, value: {} }),
                activation: {
                    trigger: "MANUAL", startup: null, ignoreRestrictions: [], requirement: 0, cost: 0,
                    initialize: () => ({ state: {}, duration: { type: "AMMO", amount: 1 } }),
                },
            } },
        };
        const initial = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
        const source = units.ref(get(initial, 0));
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

test("ammunition attacks require exactly one release, even for untyped JavaScript callers", () => {
    const timing = {
        type: "FIXED", durationTicks: 0,
        triggers: [...immediate.triggers, { type: "RELEASE", offsetTicks: 0 }],
    };
    const attack = createSkillAttack({
        id: "invalid-shot", normalAttack: true, ammoPerAction: 1,
        consumeAt: "RELEASE", checkAt: "AFTER_OUTPUT", applyWay: "NONE",
        period: { type: "FIXED", ticks: 1 },
        prepare: (state, source) => ({ state, value: { timing, targets: [source], hitType: null } }),
        output: state => state,
    });
    const definition = {
        id: "operator", vitality: vitality(), hooks: Hooks.empty(),
        action: { speed: attribute(100), interval: attribute(1), engagementAttack: null, definitions: [attack], select: state => ({ state, value: [] }) },
        skill: { definition: {
            id: "ammo", sp: null, initialize: state => ({ state, value: {} }),
            activation: {
                trigger: "MANUAL", startup: null, ignoreRestrictions: [], requirement: 0, cost: 0,
                initialize: () => ({ state: {}, duration: { type: "AMMO", amount: 1 } }),
            },
        } },
    };
    const initial = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const source = units.ref(get(initial, 0));
    const activated = skills.activate(initial, skills.ref(source.get(initial).skill), null);
    const action = actions.ref(source.get(activated.state).action.actions.get(attack));
    assert.throws(() => actions.start(activated.state, action), /exactly one RELEASE/);
    assert.equal(activated.value.get(activated.state).duration.remaining, 1);
});
