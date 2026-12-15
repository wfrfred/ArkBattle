// Contract: [common Content recipes](../../../../../docs/content/common/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { Hooks } from "../../../dist/core/hook.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../dist/core/unit/capability/skill/index.js";
import * as paidCast from "../../../dist/content/common/actions/paid-cast.js";
import { battle } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";
import { attribute, vitality } from "../../helpers/attribute.js";
import { definition as skill } from "../../helpers/skill.js";

function fixture({ rejected = false, interruptedOnStart = false } = {}) {
    const ended = [];
    const cast = {
        id: "test/cast", normalAttack: false, applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare(state, host) {
            const activation = host.get(state).skill.activation;
            return { state, value: rejected ? null : { binding: skills.ref(activation) } };
        },
        onStart: (state, _host, self) => interruptedOnStart
            ? actions.cancel(state, actions.ref(self), "NO_TARGET")
            : state,
        onTick: state => state,
        onEnd(state, _host, self, _action, end) {
            ended.push(["cast", end]);
            return paidCast.endActivation(state, self.state.binding, end);
        },
    };
    const spawned = spawn(battle(), {
        id: "paid-cast-fixture", hooks: Hooks.empty(), vitality: vitality(100),
        action: {
            speed: attribute(100), interval: attribute(30), engagementAttack: null,
            definitions: [cast], select: state => ({ state, value: [] }),
        },
        skill: { definition: skill({ activation: {
            trigger: "MANUAL", startup: null, requirement: 2, cost: 2, ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart: (state, host, self) =>
                paidCast.start(state, host, skills.ref(self), cast, "EXPLICIT"),
            onEnd(state, host, self, _skill, end) {
                ended.push(["activation", end]);
                return paidCast.cancel(state, host, skills.ref(self), cast, s => s.binding, "MODE_CHANGED");
            },
        } }) },
    }, [1, 1]);
    return { state: spawned.state, host: spawned.ref, cast, ended };
}

function activate(state, host) {
    return skills.activate(state, skills.ref(host.get(state).skill), null);
}

test("a non-attack cast and its paid activation end each other only for the bound round", () => {
    const { state: initial, host, cast, ended } = fixture();
    const first = activate(initial, host);
    const execution = actions.ref(host.get(first.state).action.actions.get(cast).execution);
    let state = actions.finish(first.state, execution);
    assert.equal(first.value.get(state), undefined);
    assert.equal(execution.get(state), undefined);
    assert.deepEqual(ended, [["cast", { type: "FINISHED" }], ["activation", { type: "FINISHED" }]]);

    state = skills.recover(state, host, "EXTERNAL", 2).state;
    const next = activate(state, host);
    state = next.state;
    const current = actions.ref(host.get(state).action.actions.get(cast).execution);
    state = paidCast.start(state, host, first.value, cast, "INTERRUPTED");
    state = paidCast.cancel(state, host, first.value, cast, s => s.binding, "MODE_CHANGED");
    assert.ok(current.get(state));

    state = skills.cancel(state, next.value, "EXPLICIT");
    assert.equal(next.value.get(state), undefined);
    assert.equal(current.get(state), undefined);
    assert.deepEqual(ended.slice(2), [
        ["activation", { type: "CANCELLED", reason: "EXPLICIT" }],
        ["cast", { type: "CANCELLED", reason: "MODE_CHANGED" }],
    ]);
});

test("a rejected cast ends its paid activation with a different reason than synchronous cancellation", () => {
    const refused = fixture({ rejected: true });
    const rejected = activate(refused.state, refused.host);
    assert.equal(rejected.value.get(rejected.state), undefined);
    assert.deepEqual(refused.ended, [["activation", { type: "CANCELLED", reason: "EXPLICIT" }]]);

    const immediate = fixture({ interruptedOnStart: true });
    const { host, cast } = immediate;
    const { state } = activate(immediate.state, host);
    assert.equal(host.get(state).skill.activation, null);
    assert.equal(host.get(state).action.actions.get(cast).execution, null);
    assert.deepEqual(immediate.ended, [
        ["cast", { type: "CANCELLED", reason: "NO_TARGET" }],
        ["activation", { type: "CANCELLED", reason: "NO_TARGET" }],
    ]);
});
