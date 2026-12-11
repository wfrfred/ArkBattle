// Contract: [skill](../../docs/architecture/skill.md).
import { Hooks } from "../../dist/core/hook.js";
import test from "node:test";
import assert from "node:assert/strict";
import { battle, get } from "../helpers/battle.js";
import { step } from "../../dist/core/battle/index.js";
import * as units from "../../dist/core/unit/index.js";
import * as skills from "../../dist/core/unit/capability/skill/index.js";
import * as actions from "../../dist/core/unit/capability/action/index.js";
import * as effects from "../../dist/core/effect/index.js";
import { silence, stun } from "../../dist/core/effects/abnormal/index.js";
import { create as modifier } from "../../dist/core/common/modifier.js";
import { update } from "../../dist/core/unit/operations.js";
import * as presence from "../../dist/core/unit/capability/presence/index.js";
import { lossCommitted } from "../../dist/core/unit/capability/vitality/index.js";
import { attribute, vitality } from "../helpers/attribute.js";
import { damage, parameters } from "../helpers/vitality.js";
import { actionCapability } from "../helpers/actions.js";
import { effectInitial } from "../helpers/effect.js";

function openingDefinition(trigger = "MANUAL", sp = { initial: 10, capacity: 10, recovery: { type: "NONE" }, recoverySpeed: attribute(0), recoveryMultiplier: attribute(1) }) {
    const opening = {
        id: "opening", normalAttack: false, applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick(state, _host, self) {
            return state.tick >= self.startedAtTick + 2 ? actions.finish(state, actions.ref(self)) : state;
        },
        onEnd(state, host, self, _action, end) {
            const skill = skills.ref(host.get(state).skill);
            assert.equal(skills.startupExecution(host.get(state)), self);
            assert.equal(skills.request(state, skill).value, false);
            assert.equal(skills.activate(state, skill, null).value, null);
            const completed = skills.completeStartup(state, skill, actions.ref(self), end);
            if (end.type === "CANCELLED") {
                assert.equal(completed.value, null);
            }
            return completed.state;
        },
    };
    const skill = {
        id: "skill-with-opening", initialize: state => ({ state, value: { starts: 0 } }),
        sp,
        activation: {
            trigger, startup: opening.id, ignoreRestrictions: [], requirement: 10, cost: 10,
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 4 } }),
            onStart(state, _host, _active, skill) {
                return skills.setState(state, skill, { starts: skill.get(state).state.starts + 1 });
            },
        },
    };
    return {
        id: "operator", hooks: Hooks.empty(),
        action: { ...actionCapability(opening), select: state => ({ state, value: [] }) },
        skill: { definition: skill },
    };
}

function openingActor(definition = openingDefinition()) {
    const state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const host = units.ref(get(state, 0));
    return { state, host, skill: skills.ref(host.get(state).skill) };
}

test("ordinary requests reserve an unpaid startup action, allow SP recovery and establish the full activation after completion", () => {
    const sp = { initial: 10, capacity: 20, recovery: { type: "TIME" }, recoverySpeed: attribute(30), recoveryMultiplier: attribute(1) };
    const { state: initial, host, skill } = openingActor(openingDefinition("MANUAL", sp));
    const restricted = update(initial, host, actions.setRestriction({ id: "block-opening", group: null, value: { allows: () => false } }));
    assert.equal(skills.canActivate(restricted, skill, null), false);
    assert.deepEqual(skills.request(restricted, skill), { state: restricted, value: false });
    assert.equal(skills.canActivate(initial, skill, null), true);
    const request = skills.request(initial, skill);
    assert.equal(request.value, true);
    let state = request.state;
    const opening = skills.startupExecution(host.get(state));
    const execution = actions.ref(opening);
    assert.equal(opening.startedAtTick, 0);
    assert.equal(skill.get(state).sp.value, 10);
    assert.equal(skill.get(state).activation, null);
    assert.equal(host.get(state).skill.activated, false);
    assert.equal(skill.get(state).state.starts, 0);
    assert.equal(skills.canActivate(state, skill, null), false);
    assert.deepEqual(skills.request(state, skill), { state, value: false });
    assert.deepEqual(skills.activate(state, skill, null), { state, value: null });
    assert.equal(skills.completeStartup(state, skill, execution, { type: "FINISHED" }).value, null);
    assert.equal(state.events.some(event => event.type === "SKILL_ACTIVATED"), false);

    const command = { type: "SKILL", ref: host, operation: "ACTIVATE" };
    state = step(step(state, [command]), [command]);
    assert.equal(skills.startupExecution(host.get(state)).ref, execution);
    assert.equal(skill.get(state).sp.value, 12);
    state = step(state, []);
    assert.equal(skills.startupExecution(host.get(state)), null);
    assert.equal(execution.get(state), undefined);
    assert.equal(skill.get(state).sp.value, 3);
    assert.equal(skill.get(state).state.starts, 1);
    assert.equal(skill.get(state).activation.startedAtTick, 2);
    assert.deepEqual(skill.get(state).activation.duration, { type: "TIME", endsAtTick: 6 });
    assert.equal(skills.completeStartup(state, skill, execution, { type: "FINISHED" }).value, null);
});

test("startup completion rechecks current SP and silence; stun cancels the uncharged opening", () => {
    const { state: initial, host, skill } = openingActor();
    const started = skills.request(initial, skill).state;
    const opening = actions.ref(skills.startupExecution(host.get(started)));
    const finish = state => actions.advance({ ...state, tick: 2 }, opening);
    const drained = finish(skills.modify(started, host, -1, true).state);
    assert.equal(skill.get(drained).sp.value, 9);
    assert.equal(skill.get(drained).activation, null);
    assert.equal(skills.startupExecution(host.get(drained)), null);

    const silenced = effects.install(started, host, silence, effectInitial).state;
    assert.equal(opening.get(silenced).lifecycle, "ACTIVE");
    const refused = finish(silenced);
    assert.equal(skill.get(refused).sp.value, 10);
    assert.equal(skill.get(refused).activation, null);
    assert.equal(skills.startupExecution(host.get(refused)), null);

    const interrupted = effects.install(started, host, stun, effectInitial).state;
    assert.equal(opening.get(interrupted), undefined);
    assert.equal(skill.get(interrupted).activation, null);
    assert.equal(skill.get(interrupted).sp.value, 10);
    assert.equal(skill.get(interrupted).state.starts, 0);
    assert.equal(skills.startupExecution(host.get(interrupted)), null);
    assert.equal(skills.canActivate(interrupted, skill, null), false);
    assert.equal(skills.completeStartup(interrupted, skill, opening, { type: "FINISHED" }).value, null);

    const departed = units.remove(started, host, { reason: "SCRIPT" });
    assert.equal(opening.get(departed), undefined);
    assert.equal(skill.get(departed), undefined);
    assert.equal(departed.events.some(event => event.type === "SKILL_ACTIVATED"), false);
});

test("startup bindings are validated and ordinary scheduled triggers request before payment", () => {
    const definition = openingDefinition();
    assert.throws(() => openingActor({ ...definition, action: actionCapability() }), /startup/);
    const { action: _action, ...withoutAction } = definition;
    assert.throws(() => openingActor(withoutAction), /startup/);

    for (const trigger of ["MANUAL", "AUTO", "PASSIVE"]) {
        const { state: initial, host, skill } = openingActor(openingDefinition(trigger));
        assert.equal(skills.startupExecution(host.get(initial)) !== null, trigger === "PASSIVE");
        const state = step(initial, trigger === "MANUAL" ? [{ type: "SKILL", ref: host, operation: "ACTIVATE" }] : []);
        assert.equal(skills.startupExecution(host.get(state)).startedAtTick, 0);
        assert.equal(skill.get(state).sp.value, 10);
        assert.equal(skill.get(state).activation, null);
    }
});

test("activation publishes payment before onStart and clears only the completed round before notification", () => {
    const observed = [];
    const initializedAtSp = [];
    const payments = [];
    const program = {
        id: "skill",
        initialize: (state) => ({ state, value: { completed: 0 } }),
        sp: { initial: 30, capacity: 40, recovery: { type: "NONE" }, recoverySpeed: attribute(0), recoveryMultiplier: attribute(1) },
        activation: {
            trigger: "MANUAL", startup: null, ignoreRestrictions: [],
            requirement: 20,
            cost: 10,
            initialize: (_state, _source, self) => {
                initializedAtSp.push(self.sp.value);
                return { state: { total: 3 }, duration: { type: "INFINITE" } };
            },
            onStart(state, source, self) {
                observed.push({
                    stage: "start",
                    sp: source.get(state).skill.sp.value,
                    current: skills.ref(self).get(state).ref,
                });
                return skills.setActivationState(state, skills.ref(self), {
                    total: 7,
                });
            },
            onEnd(state, source, self, skill, end) {
                const reference = skills.ref(self);
                state = skills.setActivationState(state, reference, {
                    ...self.state,
                    cleaned: true,
                });
                const current = reference.get(state);
                assert.equal(current.lifecycle, "ENDING");
                assert.equal(current.state.cleaned, true);
                observed.push({ stage: "end", total: current.state.total, end });
                return skills.setState(state, skill, {
                    completed: skill.get(state).state.completed + 1,
                });
            },
        },
    };
    const definition = {
        id: "operator",
        hooks: Hooks.empty(),
        presence: {},
        skill: { definition: program },
    };
    let state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const source = units.ref(get(state, 0));
    const reference = skills.ref(source.get(state).skill);
    state = update(state, source, units.compose(units.setHook(skills.activationStarted, {
            id: "hide-on-start", priority: 0,
            invoke: (state, { host }) => ({ state: update(state, host, presence.disappear()), value: undefined }),
        }), units.compose(units.setHook(skills.spPaid, {
            id: "observe-payment", priority: 0,
            invoke(state, { host, event }) {
                payments.push([event.amount, event.previous, event.current, skills.ref(host.get(state).skill.activation)]);
                return { state, value: undefined };
            },
        }), units.setHook(skills.activationEnded, {
            id: "observe-end", priority: 0,
            invoke(state, { host, event }) {
                observed.push({
                    stage: "notified",
                    activation: host.get(state).skill.activation,
                    ref: event.ref,
                });
                return { state, value: undefined };
            },
        }))));
    const insufficient = skills.modify(state, source, -15, false).state;
    const rejected = skills.activate(insufficient, reference, null);
    assert.equal(rejected.value, null);
    assert.equal(rejected.state, insufficient);
    assert.deepEqual(initializedAtSp, []);
    assert.deepEqual(payments, []);
    const first = skills.activate(state, reference, null);
    state = first.state;
    assert.deepEqual(initializedAtSp, [30]);
    assert.deepEqual(payments, [[10, 30, 20, first.value]]);
    assert.equal(payments[0][3], first.value);
    assert.notEqual(first.value, null);
    assert.deepEqual(observed[0], { stage: "start", sp: 20, current: first.value });
    assert.equal(observed[0].current, first.value);
    state = skills.finish(state, first.value);
    assert.deepEqual(observed.slice(1), [
        { stage: "end", total: 7, end: { type: "FINISHED" } },
        { stage: "notified", activation: null, ref: first.value },
    ]);
    assert.equal(observed[2].ref, first.value);
    assert.equal(reference.get(state).state.completed, 1);
    assert.throws(() => skills.setActivationState(state, first.value, { total: 0 }), RangeError);

    assert.equal(skills.activate(state, reference, null).value, null);
    state = update(state, source, presence.appear([1, 1]));
    const second = skills.activate(state, reference, null);
    state = skills.finish(second.state, first.value);
    assert.equal(second.value.get(state).lifecycle, "ACTIVE");
    state = skills.cancel(state, second.value, "STOPPED");
    assert.equal(reference.get(state).state.completed, 2);
    assert.deepEqual(
        state.events.filter(event => event.type.startsWith("SKILL_")).map(event => event.type),
        ["SKILL_ACTIVATED", "SKILL_ENDED", "SKILL_ACTIVATED", "SKILL_ENDED"],
    );
    assert.deepEqual(initializedAtSp, [30, 20]);
    assert.equal(skills.activate(state, reference, null).value, null);
});

test("per-call activation parameters preserve ordinary policy and still require sufficient SP", () => {
    const payments = [];
    const observed = [];
    const program = {
        id: "special-start", sp: { initial: 3, capacity: 20, recovery: { type: "NONE" }, recoverySpeed: attribute(0), recoveryMultiplier: attribute(1) },
        initialize: state => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL", startup: null, ignoreRestrictions: [], requirement: 10, cost: 7,
            accepts() {
                observed.push("accepts");
                return true;
            },
            initialize() {
                observed.push("initialize");
                return { state: {}, duration: { type: "INFINITE" } };
            },
        },
    };
    const definition = {
        id: "operator", hooks: Hooks.empty().set(skills.spPaid, {
            id: "observe-payment", priority: 0,
            invoke(state, { event }) {
                payments.push([event.amount, event.previous, event.current]);
                return { state, value: undefined };
            },
        }),
        skill: { definition: program },
    };
    let state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const source = units.ref(get(state, 0));
    const reference = skills.ref(source.get(state).skill);
    state = update(state, source, skills.setRestriction("activationRestrictions", {
        id: "observe", group: null, value: { allows() {
            observed.push("restriction");
            return true;
        } },
    }));
    assert.equal(skills.canActivate(state, reference, null), false);
    assert.equal(skills.activate(state, reference, null).value, null);
    assert.equal(skills.canActivate(state, reference, { requirement: 4, cost: 0 }), false);
    const belowRequirement = skills.activate(state, reference, { requirement: 4, cost: 0 });
    assert.equal(belowRequirement.value, null);
    assert.equal(belowRequirement.state, state);
    assert.equal(skills.canActivate(state, reference, { requirement: 0, cost: 4 }), false);
    const belowPayment = skills.activate(state, reference, { requirement: 0, cost: 4 });
    assert.equal(belowPayment.value, null);
    assert.equal(belowPayment.state, state);
    assert.deepEqual(payments, []);
    assert.deepEqual(observed, []);

    assert.equal(skills.canActivate(state, reference, { requirement: 0, cost: 0 }), true);
    assert.deepEqual(observed, ["restriction", "accepts"]);
    assert.deepEqual(payments, []);
    const free = skills.activate(state, reference, { requirement: 0, cost: 0 });
    state = free.state;
    assert.notEqual(free.value, null);
    assert.deepEqual(observed, ["restriction", "accepts", "restriction", "accepts", "initialize"]);
    assert.equal(skills.canActivate(state, reference, { requirement: 0, cost: 0 }), false);
    assert.equal(get(state, 0).skill.sp.value, 3);
    assert.deepEqual(payments, [[0, 3, 3]]);
    assert.equal(reference.get(state).definition, program);
    assert.equal(program.activation.requirement, 10);
    assert.equal(program.activation.cost, 7);
    state = skills.finish(state, free.value);
    assert.equal(skills.activate(state, reference, null).value, null);
    state = skills.modify(state, source, 7, false).state;
    assert.equal(skills.canActivate(state, reference, null), true);
    const ordinary = skills.activate(state, reference, null);
    assert.notEqual(ordinary.value, null);
    assert.equal(get(ordinary.state, 0).skill.sp.value, 3);
    assert.deepEqual(payments[1], [7, 10, 3]);
});

test("canActivate shares eligibility without initializing, paying, notifying or changing State", () => {
    let acceptsCalls = 0;
    let initialized = 0;
    let started = 0;
    let notifications = 0;
    const ignored = { allows: () => false };
    const other = { ...ignored };
    const program = {
        id: "query", sp: { initial: 8, capacity: 10, recovery: { type: "NONE" }, recoverySpeed: attribute(0), recoveryMultiplier: attribute(1) },
        initialize: state => ({ state, value: { allowed: false } }),
        activation: {
            trigger: "MANUAL", startup: null, ignoreRestrictions: [ignored], requirement: 8, cost: 5,
            accepts(state, host, self) {
                acceptsCalls++;
                assert.equal(host.get(state).skill, self);
                return self.state.allowed;
            },
            initialize() {
                initialized++;
                return { state: {}, duration: { type: "INFINITE" } };
            },
            onStart(state) {
                started++;
                return state;
            },
            onEnd(state, _host, self, reference) {
                assert.equal(self.lifecycle, "ENDING");
                assert.equal(skills.canActivate(state, reference, { requirement: 0, cost: 0 }), false);
                return state;
            },
        },
    };
    const observe = id => ({ id, priority: 0, invoke(state) {
        notifications++;
        return { state, value: undefined };
    } });
    const definition = {
        id: "operator", presence: {}, skill: { definition: program },
        hooks: Hooks.empty().set(skills.activationStarted, observe("start")).set(skills.spPaid, observe("payment")),
    };
    let state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const source = units.ref(get(state, 0));
    const reference = skills.ref(source.get(state).skill);
    assert.equal(skills.canActivate(state, reference, null), false);
    assert.equal(acceptsCalls, 1);
    state = skills.setState(state, reference, { allowed: true });
    for (const id of ["one", "two"]) {
        state = update(state, source, skills.setRestriction("activationRestrictions", { id, group: null, value: ignored }));
    }
    const restricted = update(state, source, skills.setRestriction("activationRestrictions", { id: "other", group: null, value: other }));
    assert.equal(skills.canActivate(restricted, reference, null), false);
    assert.equal(acceptsCalls, 1, "only the exact ignored restriction is exempt, and rejection precedes accepts");
    assert.equal(skills.canActivate(update(state, source, presence.disappear()), reference, null), false);
    const snapshot = source.get(state);

    assert.equal(skills.canActivate(state, reference, null), true);
    assert.equal(skills.canActivate(state, reference, null), true);
    assert.equal(acceptsCalls, 3);
    assert.equal(initialized, 0);
    assert.equal(started, 0);
    assert.equal(notifications, 0);
    assert.equal(source.get(state), snapshot);
    assert.equal(snapshot.skill.sp.value, 8);
    assert.equal(snapshot.skill.activation, null);

    const activated = skills.activate(state, reference, null);
    assert.notEqual(activated.value, null);
    assert.equal(acceptsCalls, 4, "activation checks accepts once per operation");
    assert.equal(initialized, 1);
    assert.equal(started, 1);
    assert.equal(notifications, 2);
    assert.equal(source.get(activated.state).skill.sp.value, 3);
    assert.equal(skills.canActivate(activated.state, reference, { requirement: 0, cost: 0 }), false);
    assert.equal(acceptsCalls, 4, "an occupied activation slot rejects before accepts");
    assert.equal(snapshot.skill.sp.value, 8, "historical state is unchanged");
    const completed = skills.finish(activated.state, activated.value);
    assert.equal(acceptsCalls, 4, "an ending slot is still occupied");
    assert.equal(skills.canActivate(completed, reference, { requirement: 0, cost: 0 }), true);
});

test("canActivate follows host lifetime, absent skill definitions, no-SP and passive rules", () => {
    const program = {
        id: "ordinary", sp: null, initialize: state => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL", startup: null, ignoreRestrictions: [], requirement: 0, cost: 0,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
        },
    };
    const passive = { ...program, id: "passive", activation: {
        ...program.activation, trigger: "PASSIVE",
        initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 0 } }),
    } };
    const programs = [program, { ...program, id: "without-activation", activation: null }, passive];
    const input = programs.map(program => ({
        definition: { id: program.id, hooks: Hooks.empty(), vitality: vitality(10), skill: { definition: program } },
        hooks: Hooks.empty(), initial: {}, position: [1, 1],
    }));
    let state = battle(input);
    const source = units.ref(get(state, 0));
    const reference = skills.ref(source.get(state).skill);
    assert.equal(skills.canActivate(state, reference, null), true);
    assert.equal(skills.canActivate(state, reference, { requirement: 1, cost: 0 }), false);
    assert.equal(skills.canActivate(state, reference, { requirement: 0, cost: 1 }), false);
    assert.equal(skills.canActivate(state, skills.ref(get(state, 1).skill), null), false);
    assert.equal(get(state, 2).skill.activation, null);
    assert.equal(get(state, 2).skill.activated, true);
    assert.equal(skills.canActivate(state, skills.ref(get(state, 2).skill), null), false);

    const observed = [];
    state = update(state, source, units.compose(units.setHook(lossCommitted, {
        id: "query-dead", priority: 0, invoke(state) {
            assert.equal(source.get(state).lifecycle, "ACTIVE");
            assert.equal(source.get(state).vitality.health.hp, 0);
            observed.push(skills.canActivate(state, reference, null));
            return { state, value: undefined };
        },
    }), units.setHook(units.removing, {
        id: "query-ending", priority: 0, invoke(state) {
            assert.equal(source.get(state).lifecycle, "ENDING");
            observed.push(skills.canActivate(state, reference, null));
            return { state, value: undefined };
        },
    })));
    state = damage(state, { attackHit: null, source: null, target: source, parameters: parameters(10, "TRUE") }).state;
    assert.deepEqual(observed, [false, false]);
    assert.equal(reference.get(state), undefined);
    assert.equal(skills.canActivate(state, reference, null), false);
    assert.equal(skills.canActivate(battle(input), reference, null), false, "same numeric unit ID is not the same identity");
    assert.throws(() => skills.canActivate(state, reference, { requirement: -1, cost: 0 }), RangeError);
    assert.throws(() => skills.canActivate(state, reference, { requirement: 0, cost: 0.5 }), RangeError);
});

test("CONTENT skips only ordinary automatic activation, not recovery, ticks or explicit activation", () => {
    let passiveStarts = 0;
    const ordinary = {
        id: "ordinary",
        initialize: state => ({ state, value: { ticks: 0 } }),
        onTick(state, _source, self) {
            return skills.setState(state, skills.ref(self), { ticks: self.state.ticks + 1 });
        },
        sp: { initial: 0, capacity: 1, recovery: { type: "TIME" }, recoverySpeed: attribute(30), recoveryMultiplier: attribute(1) },
        activation: {
            trigger: "AUTO", startup: null, ignoreRestrictions: [], requirement: 1, cost: 1,
            initialize: () => ({ state: { ticks: 0 }, duration: { type: "TIME", durationTicks: 2 } }),
            onTick(state, _source, self) {
                return skills.setActivationState(state, skills.ref(self), { ticks: self.state.ticks + 1 });
            },
        },
    };
    const content = { ...ordinary, id: "content-auto", activation: { ...ordinary.activation, trigger: "CONTENT" } };
    const passive = { ...ordinary, id: "passive", sp: null, activation: {
        ...ordinary.activation, trigger: "PASSIVE", requirement: 0, cost: 0,
        accepts: (_state, _source, self) => self.state.ticks > 0,
        initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 0 } }),
        onStart(state) {
            passiveStarts++;
            return state;
        },
    } };
    let state = battle([ordinary, content, passive].map(program => ({
        definition: { id: program.id, hooks: Hooks.empty(), skill: { definition: program } },
        hooks: Hooks.empty(), initial: {}, position: [1, 1],
    })));
    const source = units.ref(get(state, 1));
    const reference = skills.ref(source.get(state).skill);
    assert.equal(get(state, 2).skill.activated, false);

    state = step(state, []);
    assert.equal(get(state, 0).skill.sp.value, 0);
    assert.notEqual(get(state, 0).skill.activation, null, "ordinary AUTO still activates");
    assert.equal(get(state, 2).skill.activated, true, "PASSIVE still retries in advance");
    assert.equal(reference.get(state).state.ticks, 1);
    assert.equal(reference.get(state).sp.value, 1);
    assert.equal(reference.get(state).activation, null);
    assert.equal(skills.canActivate(state, reference, null), true);

    state = step(state, [{ type: "SKILL", ref: source, operation: "ACTIVATE" }]);
    assert.equal(reference.get(state).activation, null, "CONTENT is not a manual command");
    assert.equal(reference.get(state).sp.value, 1);
    const activated = skills.activate(state, reference, null);
    assert.ok(activated.value);
    state = activated.state;
    assert.equal(reference.get(state).sp.value, 0);
    assert.equal(skills.canActivate(state, reference, null), false);
    state = step(state, []);
    assert.equal(activated.value.get(state).state.ticks, 1);
    assert.equal(reference.get(state).state.ticks, 3);
    state = step(step(state, []), []);
    assert.equal(activated.value.get(state), undefined);
    state = step(state, []);
    assert.equal(reference.get(state).activation, null);
    assert.equal(reference.get(state).sp.value, 1);
    assert.equal(skills.canActivate(state, reference, null), true);
    assert.equal(passiveStarts, 1);
});

test("cancellation during payment notification retains payment and suppresses the old onStart", () => {
    const program = {
        id: "skill",
        initialize: (state) => ({ state, value: { started: false } }),
        sp: { initial: 10, capacity: 10, recovery: { type: "NONE" }, recoverySpeed: attribute(0), recoveryMultiplier: attribute(1) },
        activation: {
            trigger: "MANUAL", startup: null, ignoreRestrictions: [],
            requirement: 10,
            cost: 10,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart: (state, _source, _self, skill) =>
                skills.setState(state, skill, { started: true }),
        },
    };
    const definition = {
        id: "operator",
        hooks: Hooks.empty(),
        skill: { definition: program },
    };
    let state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const source = units.ref(get(state, 0));
    state = update(state, source, units.setHook(skills.spPaid, {
            id: "stop", priority: 0,
            invoke(state, { host }) {
                const current = host.get(state).skill.activation;
                return {
                    state: skills.cancel(state, skills.ref(current), "STOPPED"),
                    value: undefined,
                };
            },
        }));
    const activated = skills.activate(state, skills.ref(source.get(state).skill), null);
    state = activated.state;
    assert.notEqual(activated.value, null);
    assert.equal(get(state, 0).skill.sp.value, 0);
    assert.equal(get(state, 0).skill.activation, null);
    assert.equal(get(state, 0).skill.state.started, false);
});

test("active operations require a declared handler and current permission, while acceptance and ending are independent", () => {
    const ordinary = {
        id: "ordinary",
        sp: null,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL", startup: null, ignoreRestrictions: [],
            requirement: 0,
            cost: 0,
            initialize: () => ({ state: { ready: false }, duration: { type: "INFINITE" } }),
        },
    };
    const controlled = {
        ...ordinary,
        id: "controlled",
        activation: {
            ...ordinary.activation,
            operations: {
                RETRIGGER(state, source, self) {
                    return skills.setActivationState(state, skills.ref(self), {
                        ready: true,
                    });
                },
                STOP(state, source, self) {
                    return skills.finish(state, skills.ref(self));
                },
            },
        },
    };
    let state = battle([ordinary, controlled].map((program) => ({
        definition: {
            id: program.id,
            hooks: Hooks.empty(),
            skill: { definition: program },
        }, hooks: Hooks.empty(), initial: {},
        position: [1, 1],
    })));
    const source = units.ref(get(state, 0));
    const first = skills.activate(state, skills.ref(source.get(state).skill), null);
    state = first.state;
    const unsupported = skills.operate(state, first.value, "STOP");
    assert.equal(unsupported.value, false);
    assert.equal(unsupported.state, state);
    state = skills.finish(state, first.value);
    assert.equal(get(state, 0).skill.activation, null);

    const controlledSource = units.ref(get(state, 1));
    const second = skills.activate(state, skills.ref(controlledSource.get(state).skill), null);
    state = update(second.state, controlledSource, skills.setRestriction("operationRestrictions", {
        id: "not-ready", group: null,
        value: {
            allows: (_state, { self, operation }) =>
                operation !== "STOP" || self.skill.activation.state.ready,
        },
    }));
    const denied = skills.operate(state, second.value, "STOP");
    assert.equal(denied.value, false);
    assert.equal(denied.state, state);
    const retriggered = skills.operate(state, second.value, "RETRIGGER");
    state = retriggered.state;
    assert.equal(retriggered.value, true);
    assert.equal(second.value.get(state).state.ready, true);
    const stopped = skills.operate(state, second.value, "STOP");
    assert.equal(stopped.value, true);
    assert.equal(get(stopped.state, 1).skill.activation, null);

    const command = operation => ({ type: "SKILL", ref: controlledSource, operation });
    const commandStarted = step(stopped.state, [command("STOP"), command("ACTIVATE"), command("RETRIGGER")]);
    assert.equal(get(commandStarted, 1).skill.activation.state.ready, true);
    const commandStopped = step(commandStarted, [command("STOP"), command("RETRIGGER")]);
    assert.equal(get(commandStopped, 1).skill.activation, null);
});

test("natural SP recovery pauses without backlog and uses current recovery speed", () => {
    const program = {
        id: "sp",
        initialize: (state) => ({ state, value: {} }),
        activation: null,
        sp: {
            initial: 1,
            capacity: 2,
            recovery: { type: "TIME" },
            recoverySpeed: attribute(7.5),
            recoveryMultiplier: attribute(1),
        },
    };
    const definition = {
        id: "operator",
        hooks: Hooks.empty(),
        skill: { definition: program },
    };
    let state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const source = units.ref(get(state, 0));
    for (let i = 0; i < 4; i++) state = step(state, []);
    assert.equal(get(state, 0).skill.sp.value, 2);
    for (let i = 0; i < 2; i++) state = step(state, []);
    state = update(state, source, skills.setRestriction("recoveryRestrictions", { id: "blocked", group: null, value: { allows: () => false } }));
    const payment = skills.pay(state, source, 2);
    state = payment.state;
    assert.deepEqual(payment.value, { type: "APPLIED", amount: 2 });
    assert.equal(skills.recover(state, source, "EXTERNAL", 1).value.type, "REJECTED");
    assert.equal(skills.modify(state, source, 1, false).value.type, "REJECTED");
    for (let i = 0; i < 5; i++) state = step(state, []);
    assert.equal(get(state, 0).skill.sp.value, 0);
    state = update(state, source, skills.removeRestriction("recoveryRestrictions", "blocked"));
    for (let i = 0; i < 3; i++) state = step(state, []);
    assert.equal(get(state, 0).skill.sp.value, 0);

    let stopped = update(state, source, skills.setSpContribution("recoverySpeed", {
        id: "stopped", group: null, value: [modifier({ multiplier: -1 })],
    }));
    stopped = step(stopped, []);
    let restarted = update(stopped, source, skills.removeSpContribution("recoverySpeed", "stopped"));
    for (let i = 0; i < 4; i++) restarted = step(restarted, []);
    assert.equal(get(restarted, 0).skill.sp.value, 0);
    restarted = step(restarted, []);
    assert.equal(get(restarted, 0).skill.sp.value, 1);

    state = step(state, []);
    assert.equal(get(state, 0).skill.sp.value, 1);

    state = update(state, source, skills.setSpContribution("recoverySpeed", {
            id: "haste", group: null,
            value: [modifier({ multiplier: 1 })],
        }));
    state = step(state, []);
    assert.equal(get(state, 0).skill.sp.value, 1);
    state = step(state, []);
    assert.equal(get(state, 0).skill.sp.value, 2);
    assert.equal(skills.recover(state, source, "EXTERNAL", 1).value.type, "REJECTED");
    state = skills.modify(state, source, -1, false).state;
    assert.equal(skills.recover(state, source, "EXTERNAL", 5).value.amount, 1);
});

test("resetRecovery discards natural SP timing even while blocked, without changing resources", () => {
    const program = {
        id: "reset-sp",
        initialize: state => ({ state, value: {} }),
        activation: null,
        sp: {
            initial: 1, capacity: 3, recovery: { type: "TIME" },
            recoverySpeed: attribute(3.75), recoveryMultiplier: attribute(1),
        },
    };
    const actionRecovery = { ...program, id: "action-sp", sp: { ...program.sp, recovery: { type: "ACTION", amount: 1 } } };
    let state = battle([program, actionRecovery].map(program => ({
        definition: { id: program.id, hooks: Hooks.empty(), skill: { definition: program } },
        hooks: Hooks.empty(), initial: {}, position: [1, 1],
    })));
    const source = units.ref(get(state, 0));
    const other = units.ref(get(state, 1));
    for (let i = 0; i < 4; i++) state = step(state, []);
    assert.deepEqual(source.get(state).skill.sp.recovery, { periodTicks: 8, remainingTicks: 4 });

    state = update(state, source, units.compose(
        skills.setRestriction("recoveryRestrictions", { id: "blocked", group: null, value: { allows: () => false } }),
        skills.setSpContribution("recoverySpeed", { id: "haste", group: null, value: [modifier({ multiplier: 1 })] }),
        skills.setSpContribution("recoveryMultiplier", { id: "boost", group: null, value: [modifier({ multiplier: 1 })] }),
    ));
    state = skills.resetRecovery(state, source);
    assert.deepEqual(source.get(state).skill.sp.recovery, { periodTicks: 2, remainingTicks: 2 });
    assert.equal(source.get(state).skill.sp.value, 1);
    state = step(state, []);
    state = update(state, source, skills.removeRestriction("recoveryRestrictions", "blocked"));
    state = step(state, []);
    assert.equal(source.get(state).skill.sp.value, 1);
    state = step(state, []);
    assert.equal(source.get(state).skill.sp.value, 2);

    state = update(state, source, skills.setSpRange("recoverySpeed", { min: 0, max: 0 }));
    state = skills.resetRecovery(state, source);
    assert.equal(source.get(state).skill.sp.recovery, null);
    assert.equal(source.get(state).skill.sp.value, 2);
    assert.equal(skills.resetRecovery(state, other), state);
});

test("TIME extension stays in its round while persistent state selects a later INFINITE duration", () => {
    const program = {
        id: "timed",
        sp: null,
        initialize: (state) => ({ state, value: { completed: 0 } }),
        activation: {
            trigger: "MANUAL", startup: null, ignoreRestrictions: [],
            requirement: 0,
            cost: 0,
            initialize: (_state, _source, self) => ({
                state: { ticks: 0 },
                duration: self.state.completed === 0
                    ? { type: "TIME", durationTicks: 5 }
                    : { type: "INFINITE" },
            }),
            onTick(state, source, self) {
                return skills.setActivationState(state, skills.ref(self), {
                    ticks: self.state.ticks + 1,
                });
            },
            onEnd(state, _source, _self, skill) {
                return skills.setState(state, skill, {
                    completed: skill.get(state).state.completed + 1,
                });
            },
        },
    };
    const definition = {
        id: "operator",
        hooks: Hooks.empty(),
        presence: {},
        skill: { definition: program },
    };
    let state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const source = units.ref(get(state, 0));
    const reference = skills.ref(source.get(state).skill);
    const first = skills.activate(state, reference, null);
    state = skills.extendTime(step(step(first.state, []), []), first.value, 3);
    state = update(state, source, presence.disappear());
    while (state.tick <= 5) state = step(state, []);
    assert.equal(first.value.get(state).duration.endsAtTick, 8);
    assert.equal(first.value.get(state).state.ticks, 6);
    while (state.tick <= 8) state = step(state, []);
    assert.equal(get(state, 0).skill.activation, null);
    state = update(state, source, presence.appear([1, 1]));
    const second = skills.activate(state, reference, null);
    state = second.state;
    while (state.tick <= 15) state = step(state, []);
    assert.deepEqual(second.value.get(state).duration, { type: "INFINITE" });
});

test("AMMO samples its charged base before payment and applies capacity, consumption, refill and exhaustion policies", () => {
    const replenishments = [];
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
    const definition = {
        id: "operator",
        hooks: Hooks.empty().set(skills.ammoReplenished, {
            id: "observe-refill", priority: 0,
            invoke(state, { event }) {
                replenishments.push(event);
                assert.deepEqual(event.ref.get(state).duration, event.current);
                return { state, value: undefined };
            },
        }),
        skill: { definition: program },
    };
    let state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const source = units.ref(get(state, 0));
    const reference = skills.ref(source.get(state).skill);
    state = update(state, source, skills.setAmmoContribution({
            id: "magazine", group: null,
            value: [{ addition: 2, ratio: 0.5 }],
        }));
    const first = skills.activate(state, reference, null);
    state = update(first.state, source, skills.removeAmmoContribution("magazine"));
    assert.equal(first.value.get(state).duration.initial, 32);
    assert.equal(first.value.get(state).state.charged, true);
    assert.equal(get(state, 0).skill.sp.value, 1);
    assert.equal(skills.resolveAmmoCapacity(5, [{ addition: 0, ratio: 0.5 }]), 7);
    state = skills.consume(state, first.value, 32).state;
    assert.equal(first.value.get(state).duration.remaining, 0);
    let restored = skills.replenish(state, first.value, 40);
    state = restored.state;
    assert.equal(restored.value.amount, 32);
    assert.deepEqual(replenishments, [{
        ref: first.value, requested: 40, amount: 32,
        previous: { type: "AMMO", initial: 32, remaining: 0, replenished: 0 },
        current: { type: "AMMO", initial: 32, remaining: 32, replenished: 32 },
    }]);
    state = skills.consume(state, first.value, 32).state;
    restored = skills.replenish(state, first.value, 1);
    state = restored.state;
    assert.equal(restored.value.amount, 0);
    state = skills.grant(state, first.value, 1).state;
    assert.equal(first.value.get(state).duration.replenished, 32);
    state = skills.consume(state, first.value).state;
    state = skills.check(state, first.value);
    assert.equal(first.value.get(state), undefined);
});

test("an ammunition count publishes one report with its requested and actual amounts", () => {
    const reports = [];
    const definition = {
        id: "operator",
        hooks: Hooks.empty().set(skills.ammoConsumed, {
            id: "observe-consume", priority: 0,
            invoke(state, { event }) {
                reports.push(event);
                assert.equal(event.ref.get(state).duration, event.current);
                if (event.amount > 0) {
                    state = skills.grant(state, event.ref, 1).state;
                }
                return { state, value: undefined };
            },
        }),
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
    const before = activated.value.get(activated.state);

    assert.throws(() => skills.consume(activated.state, activated.value, 0), RangeError);
    assert.throws(() => skills.consume(activated.state, activated.value, { requested: 1, amount: 2 }), RangeError);
    const spared = skills.consume(activated.state, activated.value, { requested: 2, amount: 0 });
    assert.deepEqual(spared.value, { type: "APPLIED", amount: 0, remaining: 1 });
    assert.equal(activated.value.get(spared.state), before);

    const empty = skills.consume(spared.state, activated.value, { requested: 0, amount: 0 });
    assert.deepEqual(empty.value, { type: "APPLIED", amount: 0, remaining: 1 });
    assert.equal(activated.value.get(empty.state), before);

    const paid = skills.consume(empty.state, activated.value, { requested: 3, amount: 2 });
    assert.deepEqual(paid.value, { type: "APPLIED", amount: 2, remaining: -1 });
    assert.equal(activated.value.get(paid.state).duration.remaining, 0);
    assert.deepEqual(reports, [
        { ref: activated.value, requested: 2, amount: 0, previous: before.duration, current: before.duration },
        { ref: activated.value, requested: 0, amount: 0, previous: before.duration, current: before.duration },
        { ref: activated.value, requested: 3, amount: 2, previous: before.duration, current: { ...before.duration, remaining: -1 } },
    ]);
    const finished = skills.check(paid.state, activated.value);
    assert.equal(skills.consume(finished, activated.value, { requested: 0, amount: 0 }).value.type, "REJECTED");
    assert.equal(reports.length, 3);
});

test("Ammo contributions registered and withdrawn during TIME affect only later AMMO durations", () => {
    const program = {
        id: "changing-duration",
        sp: null,
        initialize: state => ({ state, value: { ammo: false } }),
        activation: {
            trigger: "MANUAL", startup: null, ignoreRestrictions: [], requirement: 0, cost: 0,
            initialize: (_state, _source, self) => ({
                state: {},
                duration: self.state.ammo
                    ? { type: "AMMO", amount: 10 }
                    : { type: "TIME", durationTicks: 5 },
            }),
        },
    };
    const definition = {
        id: "operator", hooks: Hooks.empty(),
        skill: { definition: program },
    };
    let state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const source = units.ref(get(state, 0));
    const reference = skills.ref(source.get(state).skill);
    const timed = skills.activate(state, reference, null);
    state = update(timed.state, source, units.compose(
        skills.setAmmoContribution({ id: "kept", group: null, value: [{ addition: 0, ratio: 0.5 }] }),
        skills.setAmmoContribution({ id: "withdrawn", group: null, value: [{ addition: 7, ratio: 0 }] }),
    ));
    state = update(state, source, skills.removeAmmoContribution("withdrawn"));
    assert.deepEqual(timed.value.get(state).duration, { type: "TIME", endsAtTick: 5 });
    state = skills.finish(state, timed.value);
    state = skills.setState(state, reference, { ammo: true });
    const ammo = skills.activate(state, reference, null);
    assert.equal(ammo.value.get(ammo.state).duration.initial, 15);
});
