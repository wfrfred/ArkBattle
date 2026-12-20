// Contract: [Action](../../../../../docs/architecture/action.md#8-普通攻击释放-hook-与移动), [Content Event](../../../../../docs/architecture/event.md#content-event).
import test from "node:test";
import assert from "node:assert/strict";
import { isContentEvent } from "../../../dist/core/battle/index.js";
import { actionBodyStarted } from "../../../dist/content/common/actions/event.js";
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
        id: "timed", normalAttack: false, applyWay: "NONE", period: { type: "FIXED", ticks: 10 },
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
        onStart(state) {
            seen.push("start");
            return state;
        },
        onTrigger(state, host, self, action, label, index) {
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
    for (const key of [actions.combatStarted, actions.beforeRelease, actions.releaseAttempt, actions.released]) {
        state = units.update(state, host, units.setHook(key, {
            id: "unexpected", priority: 0,
            invoke() { assert.fail(`neutral labels must not dispatch ${key.name}`); },
        }));
    }
    const started = actions.start({ ...state, tick: 1 }, action);
    assert.notEqual(started.value, null);
    assert.deepEqual(seen, []);
    state = advance(started.state, started.value, 1);
    assert.deepEqual(seen, ["start", ["OPEN", 0], ["RELEASE", 1], ["OPEN", 2], "end"]);
    assert.equal(started.value.get(state), undefined);
    assert.equal(action.get(state).cooldown.readyAtTick, 11);
    assert.equal(state.events.some(event => event.type === "ACTION_RELEASED"), false);
});

test("reentering a timed action runs each callback once and reads the latest round", () => {
    const seen = [];
    const definition = program(fixed(4, [trigger("A", 0), trigger("B", 0), trigger("C", 2)]), {
        scalePeriod: () => 100,
        prepare: state => ({ state, value: { timing: fixed(4, [trigger("A", 0), trigger("B", 0), trigger("C", 2)]), round: { count: 0 } } }),
        onStart(state, host, self) {
            seen.push("start");
            return actions.advance(state, actions.ref(self));
        },
        onTrigger(state, host, self, action, label, index) {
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
    next = advance(next, started.value, 3);
    assert.notEqual(started.value.get(next), undefined);
    assert.equal(started.value.get(advance(next, started.value, 4)), undefined);
});

test("onStart and trigger programs can cancel or remove their source without further callbacks", () => {
    for (const [stage, departure] of [["onStart", "cancel"], ["onTrigger", "remove"]]) {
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
});

test("scaled actions sample the latest host after preparation, then resample only at the beginning boundary", () => {
    const timing = { type: "SCALED", beginTicks: 10, durationTicks: 20, minScale: 0, maxScale: null,
        triggers: [trigger("A", 0), trigger("B", 3), trigger("C", 20)] };
    const seen = [];
    const definition = program(timing, {
        scalePeriod(state, unit) {
            return actions.resolveSpeed(unit) / 10;
        },
        prepare(state, host) {
            state = units.update(state, host, actions.setSpeedContribution({
                id: "fast", group: null, value: [modifier({ addition: 100 })],
            }));
            return { state, value: { timing, round: {} } };
        },
        onTrigger(state, host, self, _action, label) {
            seen.push([state.tick, label]);
            return state;
        },
    });
    const { state, host, action } = setup(definition);
    const started = actions.start(state, action);
    const execution = started.value;
    let next = advance(started.state, execution, 0);
    next = units.update(next, host, actions.removeSpeedContribution("fast"));
    next = advance(next, execution, 6);
    assert.deepEqual(seen, []);
    next = advance(next, execution, 7);
    next = units.update(next, host, actions.setSpeedContribution({
        id: "changed-again", group: null, value: [modifier({ addition: 300 })],
    }));
    next = advance(next, execution, 8);
    next = advance(next, execution, 14);
    assert.deepEqual(seen, [[7, "A"], [8, "B"], [14, "C"]]);
    next = advance(next, execution, 19);
    assert.notEqual(execution.get(next), undefined);
    next = advance(next, execution, 20);
    assert.equal(execution.get(next), undefined);
    const bodies = next.events.filter(event => isContentEvent(event, actionBodyStarted));
    assert.deepEqual(bodies.map(event => event.tick), [7]);
    assert.equal(bodies[0].payload.execution, execution);
    assert.equal(bodies[0].payload.timeFactor, 1 / 3);
});

test("timed completion waits for all triggers, the sampled deadline and the completion condition", () => {
    for (const cancel of [false, true]) {
        const seen = [];
        const definition = program(fixed(4, [trigger("A", 0), trigger("B", 2)]), {
            onTrigger(state, _host, _self, _action, label) {
                seen.push([label, state.tick]);
                return state;
            },
            canFinish(state) {
                seen.push(["check", state.tick]);
                return state.tick >= 7;
            },
            onEnd(state, _host, _self, _action, end) {
                seen.push([end.type, state.tick]);
                return state;
            },
        });

        const { state, action } = setup(definition);
        const started = actions.start(state, action);
        let next = started.state;
        for (let tick = 0; tick <= 5; tick++) {
            next = advance(next, started.value, tick);
        }
        assert.deepEqual(seen, [["A", 0], ["B", 2], ["check", 4], ["check", 5]]);
        assert.equal(started.value.get(next).lifecycle, "ACTIVE");

        if (cancel) {
            next = actions.cancel(next, started.value, "INTERRUPTED");
            assert.equal(started.value.get(next), undefined);
            assert.deepEqual(seen.slice(-1), [["CANCELLED", 5]]);
        } else {
            next = advance(next, started.value, 6);
            assert.equal(started.value.get(next).lifecycle, "ACTIVE");
            next = advance(next, started.value, 7);
            assert.equal(started.value.get(next), undefined);
            assert.deepEqual(seen.slice(4), [["check", 6], ["check", 7], ["FINISHED", 7]]);
        }
    }
});

test("preparation that removes the host cannot start", () => {
    const definition = program(null, {
        scalePeriod: (_state, unit) => actions.resolveSpeed(unit),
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
