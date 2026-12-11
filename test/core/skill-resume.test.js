// Contract: [skill](../../docs/architecture/skill.md), [deployment](../../docs/architecture/deployment.md).
import assert from "node:assert/strict";
import test from "node:test";
import { step } from "../../dist/core/battle/index.js";
import * as deployment from "../../dist/core/battle/deployment/index.js";
import * as cards from "../../dist/core/battle/deployment/deck/card/index.js";
import * as effects from "../../dist/core/effect/index.js";
import { Hooks } from "../../dist/core/hook.js";
import { secondsToTicks } from "../../dist/core/tick.js";
import * as actions from "../../dist/core/unit/capability/action/index.js";
import * as skills from "../../dist/core/unit/capability/skill/index.js";
import { removing } from "../../dist/core/unit/hook.js";
import { actionCapability } from "../helpers/actions.js";
import { attribute, vitality } from "../helpers/attribute.js";
import { battle } from "../helpers/battle.js";
import { createCardDefinition } from "../helpers/deployable.js";
import { effectInitial } from "../helpers/effect.js";
import { advanceTo } from "../helpers/scenario.js";
import { definition as skillDefinition } from "../helpers/skill.js";

const roundEffect = { id: "round-effect", group: null, initialize: () => ({}) };

function resumeScenario(durationTicks, operations) {
    const entered = [];
    const calls = [];
    const ends = [];
    const scopedEffects = [];
    const opening = {
        id: "opening", normalAttack: false, applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare(state) {
            calls.push("opening");
            return { state, value: {} };
        },
        onTick: (state, _host, self) => actions.finish(state, actions.ref(self)),
        onEnd(state, host, self, _action, end) {
            return skills.completeStartup(state, skills.ref(host.get(state).skill), actions.ref(self), end).state;
        },
    };

    function attachEffect(state, active) {
        const effect = effects.install(state, null, roundEffect, {
            ...effectInitial, scopes: [skills.ref(active)],
        });
        assert.notEqual(effect.value, null);
        scopedEffects.push(effect.value);
        return effect.state;
    }

    const unitDefinition = {
        id: "operator",
        occupancy: { slot: "OCCUPANT" },
        deployable: { placement: "MELEE", retreatRestrictions: [], refund: null },
        vitality: vitality(100),
        action: { ...actionCapability(opening), select: state => ({ state, value: [] }) },
        hooks: Hooks.empty().set(removing, {
            id: "save-round", priority: 0,
            invoke(state, { unit, reason }) {
                const active = unit.skill.activation;
                if (
                    reason === "REDEPLOY_SELF" &&
                    active?.lifecycle === "ACTIVE" &&
                    active.duration.type === "TIME" &&
                    active.duration.endsAtTick > state.tick
                ) {
                    state = cards.setState(state, unit.deployable.card, {
                        saved: {
                            elapsedTicks: state.tick - active.startedAtTick,
                            remainingTicks: active.duration.endsAtTick - state.tick,
                            state: active.state,
                        },
                    });
                }
                return { state, value: undefined };
            },
        }).set(skills.activationStarted, {
            id: "record-started", priority: 0,
            invoke(state) {
                calls.push("activationStarted");
                return { state, value: undefined };
            },
        }).set(skills.spPaid, {
            id: "record-paid", priority: 0,
            invoke(state, { event }) {
                calls.push(["spPaid", event.amount]);
                return { state, value: undefined };
            },
        }),
        skill: { definition: skillDefinition({
            sp: { initial: 2, capacity: 2, recovery: { type: "NONE" }, recoverySpeed: attribute(0), recoveryMultiplier: attribute(1) },
            onEnter(state, host, self) {
                entered.push(host);
                const { card } = host.get(state).deployable;
                const { saved } = card.get(state).state;
                if (saved === null) {
                    return state;
                }
                const claimed = cards.setState(state, card, { saved: null });
                const resumed = skills.resume(claimed, skills.ref(self), saved);
                return resumed.value === null ? state : resumed.state;
            },
            activation: {
                trigger: "MANUAL", startup: opening.id, ignoreRestrictions: [], requirement: 2, cost: 2,
                accepts: (state, host) => host.get(state).occupancy.tile[0] === 1,
                initialize() {
                    calls.push("initialize");
                    return { state: { phase: 0 }, duration: { type: "TIME", durationTicks } };
                },
                onStart(state, _host, active) {
                    calls.push("onStart");
                    return attachEffect(state, active);
                },
                onResume(state, host, active, skill) {
                    calls.push("onResume");
                    assert.equal(skill.get(state).activation, active);
                    assert.equal(host.get(state).skill.activated, true);
                    assert.equal(host.get(state).deployable.card.get(state).state.saved, null);
                    return attachEffect(state, active);
                },
                onTick: (state, _host, active) =>
                    skills.setActivationState(state, skills.ref(active), { phase: active.state.phase + 1 }),
                onEnd(state, _host, _active, _skill, end) {
                    ends.push(end);
                    return state;
                },
                operations,
            },
        }) },
    };
    const initial = battle([], { initialCards: [{
        definition: createCardDefinition({ initialize: state => ({ state, value: { saved: null } }) }),
        unitDefinition,
    }] });
    const [card] = [...cards.all(initial)].map(cards.ref);
    const placed = cards.deploy(initial, { card, tilePosition: [1, 1], direction: "RIGHT", quote: null, restrictions: [] });
    const original = placed.value;
    const started = step(placed.state, [{ type: "SKILL", ref: original, operation: "ACTIVATE" }]);
    const active = skills.ref(original.get(started).skill.activation);
    const state = step(started, []);
    return { state, card, original, active, entered, calls, ends, scopedEffects };
}

test("same-Card replacement silently restores a new activation with ordinary STOP handling", () => {
    const { state, card, original, active, entered, calls, ends, scopedEffects } = resumeScenario(secondsToTicks(30), {
        STOP: (state, _host, current) => skills.cancel(state, skills.ref(current), "STOPPED"),
    });
    const initial = advanceTo(state, active.get(state).startedAtTick + secondsToTicks(10));
    assert.equal(original.get(initial).skill.sp.value, 0);
    const [oldEffect] = scopedEffects;
    const moved = deployment.redeploy(initial, original, [2, 1], null, "SELF");
    const replacement = moved.value;
    assert.notEqual(replacement, null);
    assert.deepEqual(entered, [original, replacement]);
    assert.equal(replacement.get(moved.state).deployable.card, card);
    assert.equal(original.get(moved.state), undefined);
    assert.equal(active.get(moved.state), undefined);
    assert.equal(oldEffect.get(moved.state), undefined);
    assert.deepEqual(ends, [{ type: "CANCELLED", reason: "DEPENDENCY" }]);

    const resumed = skills.ref(replacement.get(moved.state).skill.activation);
    assert.notEqual(resumed, active);
    assert.equal(resumed.get(moved.state).duration.endsAtTick - moved.state.tick, secondsToTicks(20));
    assert.equal(replacement.get(moved.state).skill.sp.value, 2);
    assert.equal(card.get(moved.state).state.saved, null);
    assert.equal(scopedEffects[1].get(moved.state).lifecycle, "ACTIVE");
    assert.deepEqual(calls, ["opening", "initialize", "activationStarted", ["spPaid", 2], "onStart", "onResume"]);
    assert.equal(moved.state.events.some(event => event.type === "SKILL_ACTIVATED"), false);

    const movedAgain = deployment.redeploy(moved.state, replacement, [3, 1], null, "SELF");
    const next = movedAgain.value;
    assert.notEqual(next, null);
    assert.equal(next.get(movedAgain.state).deployable.card, card);
    assert.equal(next.get(movedAgain.state).skill.activation.state, resumed.get(moved.state).state);
    assert.equal(resumed.get(movedAgain.state), undefined);
    assert.equal(scopedEffects[1].get(movedAgain.state), undefined);
    assert.deepEqual(calls, [
        "opening", "initialize", "activationStarted", ["spPaid", 2], "onStart", "onResume", "onResume",
    ]);

    const stopped = step(movedAgain.state, [{ type: "SKILL", ref: next, operation: "STOP" }]);
    assert.deepEqual(ends.at(-1), { type: "CANCELLED", reason: "STOPPED" });
    assert.equal(next.get(stopped).skill.activation, null);
    assert.equal(scopedEffects[2].get(stopped), undefined);
    const returned = deployment.redeploy(stopped, next, [1, 1], null, "SELF");
    assert.notEqual(returned.value, null);
    assert.equal(returned.value.get(returned.state).skill.activation, null);
    assert.deepEqual(ends, [
        { type: "CANCELLED", reason: "DEPENDENCY" },
        { type: "CANCELLED", reason: "DEPENDENCY" },
        { type: "CANCELLED", reason: "STOPPED" },
    ]);
});

test("delayed Card entry resumes phase and remaining ticks before ordinary expiry", () => {
    const { state: initial, card, original, active, ends, entered, calls } = resumeScenario(5);
    const failed = deployment.redeploy(initial, original, [-1, 1], null, "SELF");
    assert.equal(failed.value, null);
    assert.equal(active.get(failed.state), undefined);
    const waiting = step(failed.state, []);
    const placed = cards.deploy(waiting, { card, tilePosition: [2, 1], direction: "RIGHT", quote: null, restrictions: [] });
    const replacement = placed.value;
    assert.notEqual(replacement, null);
    const activeSkill = replacement.get(placed.state).skill;
    const resumed = skills.ref(activeSkill.activation);
    assert.equal(placed.state.tick - activeSkill.activation.startedAtTick, 2);
    assert.equal(activeSkill.activation.duration.endsAtTick - placed.state.tick, 3);
    assert.deepEqual(activeSkill.activation.state, { phase: 1 });
    assert.deepEqual(skills.operate(placed.state, resumed, "STOP"), { state: placed.state, value: false });

    const advanced = step(placed.state, []);
    assert.deepEqual(resumed.get(advanced).state, { phase: 2 });
    const deadline = step(step(advanced, []), []);
    assert.equal(deadline.tick, activeSkill.activation.duration.endsAtTick);
    assert.equal(resumed.get(deadline).lifecycle, "ACTIVE");
    const expired = step(deadline, []);
    assert.equal(resumed.get(expired), undefined);
    assert.deepEqual(ends.at(-1), { type: "FINISHED" });

    const moved = deployment.redeploy(expired, replacement, [3, 1], null, "SELF");
    assert.notEqual(moved.value, null);
    assert.deepEqual(entered, [original, replacement, moved.value]);
    assert.equal(moved.value.get(moved.state).skill.activation, null);
    assert.equal(calls.filter(call => call === "onResume").length, 1);
    assert.deepEqual(ends, [{ type: "CANCELLED", reason: "DEPENDENCY" }, { type: "FINISHED" }]);
});
