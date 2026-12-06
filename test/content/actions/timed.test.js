// Contract: [Content](../../../docs/architecture/content.md).
import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../../../dist/content/common/actions/timed.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as units from "../../../dist/core/unit/index.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import { battle, get } from "../../helpers/battle.js";
import { actionCapability } from "../../helpers/actions.js";

const trigger = (type, offsetTicks) => ({ type, offsetTicks });
const fixed = (durationTicks, triggers) => ({ type: "FIXED", durationTicks, triggers });

function program(timing, overrides = {}) {
    return create({
        id: "timed", tags: [], applyWay: "NONE", period: { type: "FIXED", ticks: 10 },
        initialize: state => ({ state, value: {} }),
        scalePeriod: null,
        prepare: state => ({ state, value: { timing, round: {} } }),
        onTrigger: state => state,
        ...overrides,
    });
}

function setup(definition) {
    const state = battle([{
        definition: { id: "host", hooks: Hooks.empty(), action: actionCapability(definition) },
        position: [1, 1], hooks: Hooks.empty(), initial: {},
    }]);
    const host = units.ref(get(state, 0));
    return { state, host, action: actions.ref(host.get(state).action.actions.get(definition)) };
}

function advance(state, execution, tick) {
    return actions.advance({ ...state, tick }, execution);
}

test("neutral fixed actions run arbitrary same-tick labels in order, with no attack release or cadence", () => {
    const seen = [];
    const definition = program(fixed(0, [trigger("OPEN", 0), trigger("RELEASE", 0), trigger("OPEN", 0)]), {
        onStart(state, host, self, action) {
            assert.equal(self.state.clock.started, true);
            assert.equal(self.state.clock.nextTrigger, 0);
            assert.equal(action.get(state).cooldown.readyAtTick, 11);
            seen.push("start");
            return state;
        },
        onTrigger(state, host, self, action, label, index) {
            assert.equal(self.state.clock.nextTrigger, index + 1);
            assert.equal(self.state.clock.timing.finishAtTick, 1);
            seen.push([label, index]);
            return state;
        },
        onEnd(state, host, self, action, end) {
            assert.deepEqual(end, { type: "FINISHED" });
            seen.push("end");
            return state;
        },
    });

    const { state: initial, host, action } = setup(definition);
    let state = actions.setCooldown(initial, action, { periodTicks: 10, readyAtTick: 0.5 });
    state = units.update(state, host, units.setHook(actions.beforeRelease, {
        id: "before", priority: 0, invoke() { assert.fail("neutral labels do not dispatch release hooks"); },
    }));
    state = units.update(state, host, units.setHook(actions.released, {
        id: "released", priority: 0, invoke() { assert.fail("neutral labels do not dispatch release hooks"); },
    }));
    const started = actions.start({ ...state, tick: 1 }, action);
    assert.notEqual(started.value, null);
    assert.deepEqual(seen, []);
    state = advance(started.state, started.value, 1);
    assert.deepEqual(seen, ["start", ["OPEN", 0], ["RELEASE", 1], ["OPEN", 2], "end"]);
    assert.equal(started.value.get(state), undefined);
    assert.equal(action.get(state).cooldown.readyAtTick, 11);
    assert.equal(state.events.some(event => event.type === "ACTION_RELEASED"), false);
});

test("started and trigger cursors are published before callbacks and reentry sees the latest round", () => {
    const seen = [];
    const definition = program(fixed(4, [trigger("A", 0), trigger("B", 0), trigger("C", 2)]), {
        prepare: state => ({ state, value: { timing: fixed(4, [trigger("A", 0), trigger("B", 0), trigger("C", 2)]), round: { count: 0 } } }),
        onStart(state, host, self) {
            seen.push("start");
            return actions.advance(state, actions.ref(self));
        },
        onTrigger(state, host, self, action, label, index) {
            assert.equal(self.state.clock.started, true);
            assert.equal(self.state.clock.nextTrigger, index + 1);
            assert.equal(self.state.round.count, index);
            seen.push(label);
            state = actions.setExecutionState(state, actions.ref(self), { ...self.state, round: { count: index + 1 } });
            return index === 0 ? actions.advance(state, actions.ref(self)) : state;
        },
    });
    const { state, action } = setup(definition);
    const started = actions.start(state, action);
    let next = advance(started.state, started.value, 0);
    assert.deepEqual(seen, ["start", "A", "B"]);
    next = advance(next, started.value, 1);
    assert.deepEqual(seen, ["start", "A", "B"]);
    next = advance(next, started.value, 2);
    assert.deepEqual(seen, ["start", "A", "B", "C"]);
    assert.equal(started.value.get(next).state.round.count, 3);
    assert.equal(started.value.get(next).state.clock.timing.finishAtTick, 4);
    assert.equal(started.value.get(advance(next, started.value, 4)), undefined);
});

test("onStart and trigger programs can cancel or remove their source without further callbacks", () => {
    for (const stage of ["onStart", "onTrigger"]) {
        for (const departure of ["cancel", "remove"]) {
            const seen = [];
            const stop = (state, host, self) => departure === "cancel"
                ? actions.cancel(state, actions.ref(self), "INTERRUPTED")
                : units.remove(state, host, { reason: "SCRIPT" });
            const definition = program(fixed(0, [trigger("A", 0), trigger("B", 0)]), {
                onStart(state, host, self) {
                    seen.push("start");
                    return stage === "onStart" ? stop(state, host, self) : state;
                },
                onTrigger(state, host, self, _action, label) {
                    seen.push(label);
                    return stage === "onTrigger" ? stop(state, host, self) : state;
                },
                onEnd(state, host, self, action, end) {
                    seen.push(end.reason);
                    return state;
                },
            });
            const { state, action } = setup(definition);
            const started = actions.start(state, action);
            const next = advance(started.state, started.value, 0);
            const reason = departure === "cancel" ? "INTERRUPTED" : "SOURCE_ABSENT";
            assert.deepEqual(seen, stage === "onStart" ? ["start", reason] : ["start", "A", reason]);
            assert.equal(started.value.get(next), undefined);
        }
    }
});

test("scaled actions sample the latest host after preparation, then resample only at the beginning boundary", () => {
    const timing = { type: "SCALED", beginTicks: 10, durationTicks: 20, minScale: 0, maxScale: null,
        triggers: [trigger("A", 0), trigger("B", 3), trigger("C", 20)] };
    const samples = [];
    const seen = [];
    const definition = program(timing, {
        scalePeriod(state, unit) {
            samples.push([state.tick, actions.resolveSpeed(unit)]);
            return actions.resolveSpeed(unit) / 10;
        },
        prepare(state, host) {
            state = units.update(state, host, actions.setSpeedContribution({
                id: "fast", group: null, value: [modifier({ addition: 100 })],
            }));
            return { state, value: { timing, round: {} } };
        },
        onTrigger(state, host, self, _action, label, index) {
            seen.push([state.tick, label, self.state.clock.timing.finishAtTick]);
            assert.equal(self.state.clock.nextTrigger, index + 1);
            return state;
        },
    });
    const { state, host, action } = setup(definition);
    const started = actions.start(state, action);
    const execution = started.value;
    assert.deepEqual(samples, [[0, 200]]);
    assert.equal(execution.get(started.state).state.clock.timing.beginUntilTick, 7);
    let next = advance(started.state, execution, 0);
    next = units.update(next, host, actions.removeSpeedContribution("fast"));
    next = advance(next, execution, 6);
    assert.deepEqual(samples, [[0, 200]]);
    next = advance(next, execution, 7);
    assert.deepEqual(samples, [[0, 200], [7, 100]]);
    next = advance(next, execution, 8);
    next = advance(next, execution, 14);
    assert.deepEqual(seen, [[7, "A", null], [8, "B", null], [14, "C", 20]]);
    assert.deepEqual(samples, [[0, 200], [7, 100]]);
    next = advance(next, execution, 20);
    assert.equal(execution.get(next), undefined);
});

test("fixed actions never invoke a provided scale resolver and rejected preparations retain their state", () => {
    const definition = program(fixed(1, [trigger("A", 0)]), {
        scalePeriod() { assert.fail("fixed timing must not resolve scale"); },
        initialize: state => ({ state, value: { rejected: false } }),
        prepare(state, host, self) {
            if (!self.state.rejected) {
                state = actions.setState(state, actions.ref(self), { rejected: true });
                return { state, value: null };
            }
            return { state, value: { timing: fixed(0, [trigger("A", 0)]), round: {} } };
        },
    });
    const { state, action } = setup(definition);
    const rejected = actions.start(state, action);
    assert.equal(rejected.value, null);
    assert.equal(action.get(rejected.state).state.rejected, true);
    const started = actions.start(rejected.state, action);
    assert.notEqual(started.value, null);
    assert.equal(started.value.get(advance(started.state, started.value, 0)), undefined);
});

test("preparation that removes the host cannot sample or start", () => {
    const definition = program(null, {
        scalePeriod() { assert.fail("a removed host must not resolve scale"); },
        prepare(state, host) {
            return { state: units.remove(state, host, { reason: "SCRIPT" }), value: {
                timing: { type: "SCALED", beginTicks: 1, durationTicks: 1, minScale: 0, maxScale: null, triggers: [trigger("A", 0)] },
                round: {},
            } };
        },
    });
    const { state, host, action } = setup(definition);
    const prepared = actions.start(state, action);
    assert.equal(prepared.value, null);
    assert.equal(host.get(prepared.state), undefined);
});
