// Contract: [action](../../../docs/architecture/action.md#8-普通攻击释放-hook-与移动).
import { attribute, vitality } from "../../helpers/attribute.js";
import { ATTACK_BEHAVIOR } from "../../../dist/core/effects/abnormal/index.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { Hooks } from "../../../dist/core/hook.js";
import * as rng from "../../../dist/core/battle/rng.js";
import { topK } from "../../../dist/core/common/collection/order.js";
import { create, createPrepared, createRelease, faceTarget } from "../../../dist/content/common/actions/attack.js";
import { attackStarted } from "../../../dist/content/common/actions/event.js";
import { isContentEvent } from "../../../dist/core/battle/index.js";
import * as targeting from "../../../dist/core/battle/targeting/index.js";
import { hasTargetable } from "../../../dist/core/unit/capability/targetable/capability.js";
import * as units from "../../../dist/core/unit/index.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import * as hpDamage from "../../../dist/core/battle/resource/hp/damage/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import { healFree } from "../../../dist/core/effects/protection.js";
import { battle as createBattle, get } from "../../helpers/battle.js";
import { unit, battle } from "../../helpers/action-fixture.js";
import * as facing from "../../../dist/core/unit/capability/facing/index.js";
import { actionCapability } from "../../helpers/actions.js";
import { setSpeedContribution } from "../../../dist/core/unit/capability/action/index.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import { update } from "../../../dist/core/unit/operations.js";
import { damage, parameters } from "../../helpers/vitality.js";
import * as healing from "../../../dist/core/battle/resource/hp/healing/index.js";
import { effectInitial } from "../../helpers/effect.js";

function select(state, source, count = 1) {
    const candidates = units.all(state).filter(hasTargetable)
        .filter(target => target.ref !== source);
    const selected = rng.sample(state, candidates, count);
    return {
        state: selected.state,
        value: selected.value.map(units.ref),
    };
}

function output(state, source, self) {
    for (const target of self.state.round.targets) {
        state = damage(state, { source, target, applyWay: "MELEE", parameters: parameters(7, "TRUE") }).state;
    }
    return state;
}

test("an attack turns once at its started program, before output, without turning again on release", () => {
    const program = create({
        id: "facing-attack", tags: [ATTACK_BEHAVIOR], period: { type: "FIXED", ticks: 10 }, timing: { type: "FIXED", durationTicks: 3, triggers: [{ type: "RELEASE", offsetTicks: 2 }] },
        applyWay: "MELEE", onStart: faceTarget, output,
        select: state => ({ state, value: [units.ref(get(state, 1))] }),
    });
    let state = createBattle([
        { definition: { id: "attacker", hooks: Hooks.empty(), facing: { restrictions: [] },
            action: actionCapability(program),
        }, position: [3, 1], hooks: Hooks.empty(), initial: { facing: { direction: "RIGHT" } } },
        { definition: { id: "target", hooks: Hooks.empty(),
            vitality: vitality(100),
        }, position: [1, 1], hooks: Hooks.empty(), initial: {} },
    ]);
    const host = units.ref(get(state, 0));
    const started = actions.start(state, actions.ref(host.get(state).action.actions.get(program)));
    assert.notEqual(started.value, null);
    assert.equal(get(started.state, 0).facing.direction, "RIGHT");
    state = actions.advance(started.state, started.value);
    assert.equal(get(state, 0).facing.direction, "LEFT");
    assert.equal(get(state, 1).vitality.health.hp, 100);

    state = update({ ...state, tick: 1 }, host, setSpeedContribution({
        id: "haste", group: null, value: [modifier({ addition: 100 })],
    }));
    state = facing.turn(state, host, "RIGHT");
    state = actions.advance({ ...state, tick: 1 }, started.value);
    assert.equal(get(state, 0).facing.direction, "RIGHT");
    state = actions.advance({ ...state, tick: 2 }, started.value);
    assert.equal(get(state, 0).facing.direction, "RIGHT");
    assert.equal(get(state, 1).vitality.health.hp, 93);
    assert.notEqual(started.value.get(state), undefined);
    state = actions.advance({ ...state, tick: 3 }, started.value);
    assert.equal(started.value.get(state), undefined);
});

test("prepared attack preserves selection state and the selected targets receive output", () => {
    let observed;
    const selectTwo = (state, source) => select(state, source, 2);
    const action = createPrepared({
        id: "random-attack", tags: [ATTACK_BEHAVIOR], period: { type: "FIXED", ticks: 10 },
        applyWay: "MELEE", output,
        initialize: state => ({ state, value: {} }),
        prepare(state, source) {
            const selected = selectTwo(state, source);
            observed = selected.state.execution.rngState;
            return { state: selected.state, value: {
                timing: { type: "FIXED", durationTicks: 3, triggers: [{ type: "RELEASE", offsetTicks: 3 }] },
                targets: selected.value, data: {},
            } };
        },
    });
    const source = unit(0, { action });
    const initial = battle(source, unit(1), unit(2), unit(3));
    const selected = selectTwo(initial, units.ref(source));
    const started = actions.start(initial, actions.ref(source.action.actions.get(action)));

    assert.notEqual(started.value, null);
    assert.equal(started.state.execution.rngState, selected.state.execution.rngState);
    assert.equal(observed, selected.state.execution.rngState);
    let state = actions.advance(started.state, started.value);
    assert.deepEqual(state.events.find(event => isContentEvent(event, attackStarted)).payload, {
        sourceUnitId: units.ref(source).id,
        targetUnitId: selected.value[0].id,
    });
    state = actions.advance({ ...state, tick: 3 }, started.value);
    const receivers = selected.value.map(reference => reference.id);
    assert.deepEqual([1, 2, 3].map(id => get(state, id).vitality.health.hp),
        [1, 2, 3].map(id => receivers.includes(id) ? 93 : 100));
});

test("an empty selection rejects the attack without losing selection state", () => {
    const action = create({
        id: "empty-attack", tags: [ATTACK_BEHAVIOR], period: { type: "FIXED", ticks: 10 },
        applyWay: "MELEE", output,
        select(state, source) {
            return { state: select(state, source).state, value: [] };
        },
        timing: () => assert.fail("a rejected attack must not compute timing"),
    });
    const source = unit(0, { action });
    const initial = battle(source, unit(1), unit(2));
    const selected = select(initial, units.ref(source));
    const started = actions.start(initial, actions.ref(source.action.actions.get(action)));

    assert.equal(started.value, null);
    assert.equal(started.state.execution.rngState, selected.state.execution.rngState);
});

test("prepared attack rejects an empty round without losing preparation state", () => {
    const action = createPrepared({
        id: "empty-round", tags: [ATTACK_BEHAVIOR], period: { type: "FIXED", ticks: 10 },
        applyWay: "MELEE", output,
        initialize: state => ({ state, value: {} }),
        prepare(state, source) {
            return {
                state: select(state, source).state,
                value: { timing: { type: "FIXED", durationTicks: 3, triggers: [{ type: "RELEASE", offsetTicks: 3 }] },
                    targets: [], data: {} },
            };
        },
    });
    const source = unit(0, { action });
    const initial = battle(source, unit(1), unit(2));
    const selected = select(initial, units.ref(source));
    const started = actions.start(initial, actions.ref(source.action.actions.get(action)));
    assert.equal(started.value, null);
    assert.equal(started.state.execution.rngState, selected.state.execution.rngState);
});

test("a release-only program needs no locked target but still runs the release pipeline", () => {
    const log = [];
    const action = createRelease({
        id: "targetless-release", tags: [ATTACK_BEHAVIOR], period: { type: "FIXED", ticks: 10 },
        applyWay: "NONE",
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {
            timing: { type: "FIXED", durationTicks: 0, triggers: [{ type: "RELEASE", offsetTicks: 0 }] },
            data: { hits: 1 },
        } }),
        onStart(state) { log.push("start"); return state; },
        onRelease(state) { log.push("release"); return state; },
        output(state, _host, self, _action, index) {
            assert.equal(self.state.round.data.hits, 1);
            assert.equal(index, 0);
            log.push("output");
            return state;
        },
        afterOutput(state) { log.push("after"); return state; },
        onEnd(state) { log.push("end"); return state; },
    });
    const source = unit(0, { action });
    const initial = battle(source);
    const started = actions.start(initial, actions.ref(source.action.actions.get(action)));
    assert.notEqual(started.value, null);
    const state = actions.advance(started.state, started.value);
    assert.deepEqual(log, ["start", "release", "output", "after", "end"]);
    assert.equal(state.events.filter(event => event.type === "ACTION_RELEASED").length, 1);
    assert.equal(state.events.some(event => isContentEvent(event, attackStarted)), false);
    assert.equal(started.value.get(state), undefined);
});

test("bound healing keeps its receivers when a later selection restriction would choose another patient", () => {
    const patient = {
        id: "patient", hooks: Hooks.empty(), targetable: { category: "DEFAULT", taunt: attribute(0, -2, 2), restrictions: [] },
        vitality: vitality(100), classification: { type: "OPERATOR", side: "ALLY", profession: "GUARD", subProfession: "DREADNOUGHT", extraProfessions: [], groupTags: [] },
    };
    const recipients = (state, source) => ({
        state,
        value: topK(units.all(state).filter(hasTargetable)
            .filter(targeting.healing(source.get(state))(state))
            .filter(target => target.ref !== source), 1, targeting.hpRatio).map(units.ref),
    });
    const program = createPrepared({
        id: "bound-healing", tags: [ATTACK_BEHAVIOR], period: { type: "FIXED", ticks: 1 }, applyWay: "NONE",
        initialize: state => ({ state, value: {} }),
        prepare(state, source) {
            const selected = recipients(state, source);
            return {
                state: effects.install(selected.state, selected.value[0], healFree, effectInitial).state,
                value: { timing: { type: "FIXED", durationTicks: 0, triggers: [{ type: "RELEASE", offsetTicks: 0 }] },
                    targets: selected.value, data: {} },
            };
        },
        output(state, source, self) {
            for (const target of self.state.round.targets) {
                for (const power of [20, 5]) {
                    const request = { source, target, parameters: { power, multiplier: 1 } };
                    state = healing.applyHealing(request, healing.calculateHealing(state, request, null), null).state;
                }
            }
            return state;
        },
    });
    let state = createBattle([
        { definition: {
            ...patient, id: "medic",
            action: actionCapability(program),
        }, position: [1, 1], hooks: Hooks.empty(), initial: {} },
        { definition: patient, position: [2, 1], hooks: Hooks.empty(), initial: {} },
        { definition: patient, position: [3, 1], hooks: Hooks.empty(), initial: {} },
    ]);
    assert.equal(actions.resolveApplyWay(get(state, 0)), "NONE");
    assert.equal(actions.resolveApplyWay(get(state, 1)), "NONE");
    for (const [id, amount] of [[1, 70], [2, 60]]) {
        const request = {
            source: null, target: units.ref(get(state, id)),
            attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", hitRecovery: true, killer: null, parameters: { type: "TRUE", attack: { power: amount, multiplier: 1, addition: 0 } },
        };
        state = hpDamage.applyDamage(request, hpDamage.calculateDamage(state, request, null), null).state;
    }
    const source = units.ref(get(state, 0));
    const [selected] = recipients(state, source).value;
    assert.equal(selected.id, 1);
    const started = actions.start(state, actions.ref(source.get(state).action.actions.get(program)));
    assert.notEqual(started.value, null);
    assert.deepEqual(recipients(started.state, source).value.map(target => target.id), [2]);
    state = actions.advance(started.state, started.value);
    assert.equal(get(state, 1).vitality.health.hp, 55);
    assert.equal(get(state, 2).vitality.health.hp, 40);
});

function timedProgram(timing) {
    return create({
        id: "timed-attack", tags: [ATTACK_BEHAVIOR], period: { type: "ATTACK_SPEED" }, timing,
        applyWay: "MELEE", select, output,
    });
}

function begin(program, intervalTicks = 30, speed = 100) {
    const actor = unit(0, { action: { ...actionCapability(program), interval: attribute(intervalTicks), speed: attribute(speed, 20) } });
    const source = units.ref(actor);
    const reference = actions.ref(actor.action.actions.get(program));
    const started = actions.start(battle(actor, unit(1)), reference);
    assert.notEqual(started.value, null);
    return { source, reference, execution: started.value, state: actions.advance(started.state, started.value) };
}

function runTo(state, execution, untilTick) {
    for (let tick = state.tick + 1; tick <= untilTick; tick++) {
        state = actions.advance({ ...state, tick }, execution);
    }
    return state;
}

test("animation scale bounds separate attack release, execution occupancy and cooldown", () => {
    const timing = {
        type: "SCALED", beginTicks: 0, durationTicks: 100, triggers: [{ type: "RELEASE", offsetTicks: 40 }],
        minScale: 0.1, maxScale: 1,
    };
    for (const { speed, release, finish, ready } of [
        { speed: 20, release: 40, finish: 100, ready: 150 },
        { speed: 600, release: 4, finish: 10, ready: 5 },
    ]) {
        const started = begin(timedProgram(timing), 30, speed);
        let state = runTo(started.state, started.execution, release - 1);
        assert.equal(get(state, 1).vitality.health.hp, 100);
        assert.equal(started.reference.get(state).cooldown.readyAtTick, ready);
        state = runTo(state, started.execution, release);
        assert.equal(get(state, 1).vitality.health.hp, 93);
        state = runTo(state, started.execution, finish - 1);
        assert.notEqual(started.execution.get(state), undefined);
        state = runTo(state, started.execution, finish);
        assert.equal(started.execution.get(state), undefined);
    }
});

test("speed changes update cooldown immediately while entered attack waits remain sampled and later rounds resample", () => {
    const started = begin(timedProgram({
        type: "SCALED", beginTicks: 0, durationTicks: 30, triggers: [{ type: "RELEASE", offsetTicks: 12 }],
        minScale: 0, maxScale: null,
    }));
    let state = runTo(started.state, started.execution, 5);
    state = update(state, started.source, setSpeedContribution({
        id: "haste", group: null, value: [modifier({ addition: 100 })],
    }));
    assert.equal(started.reference.get(state).cooldown.readyAtTick, 17.5);
    state = runTo(state, started.execution, 11);
    assert.equal(get(state, 1).vitality.health.hp, 100);
    state = runTo(state, started.execution, 12);
    assert.equal(get(state, 1).vitality.health.hp, 93);
    state = runTo(state, started.execution, 29);
    assert.notEqual(started.execution.get(state), undefined);
    state = runTo(state, started.execution, 30);
    assert.equal(started.execution.get(state), undefined);

    const second = actions.start(state, started.reference);
    state = actions.advance(second.state, second.value);
    state = runTo(state, second.value, 35);
    assert.equal(get(state, 1).vitality.health.hp, 93);
    state = runTo(state, second.value, 36);
    assert.equal(get(state, 1).vitality.health.hp, 86);
    state = runTo(state, second.value, 44);
    assert.notEqual(second.value.get(state), undefined);
    state = runTo(state, second.value, 45);
    assert.equal(second.value.get(state), undefined);
});

test("Begin retains its entered wait and cached budget while the later main segment samples current speed", () => {
    for (const { speedChange, release, finish } of [
        { speedChange: 100, release: 15, finish: 30 },
        { speedChange: -80, release: 30, finish: 31 },
    ]) {
        const started = begin(timedProgram({
            type: "SCALED", beginTicks: 10, durationTicks: 20, triggers: [{ type: "RELEASE", offsetTicks: 10 }],
            minScale: 0, maxScale: null,
        }));
        let state = runTo(started.state, started.execution, 5);
        state = update(state, started.source, setSpeedContribution({
            id: "changed-speed", group: null, value: [modifier({ addition: speedChange })],
        }));
        state = runTo(state, started.execution, release - 1);
        assert.equal(get(state, 1).vitality.health.hp, 100);
        state = runTo(state, started.execution, release);
        assert.equal(get(state, 1).vitality.health.hp, 93);
        state = runTo(state, started.execution, finish - 1);
        assert.notEqual(started.execution.get(state), undefined);
        state = runTo(state, started.execution, finish);
        assert.equal(started.execution.get(state), undefined);
    }
});

test("all due triggers drain in order, and only RELEASE runs the complete release pipeline", () => {
    for (const tail of ["RELEASE", "OUTPUT"]) {
        const log = [];
        const program = create({
            id: "multi-attack", tags: [ATTACK_BEHAVIOR], period: { type: "ATTACK_SPEED" },
            timing: {
                type: "SCALED", beginTicks: 0, durationTicks: 1,
                triggers: [{ type: "RELEASE", offsetTicks: 1 }, ...[0, 1].map(() => ({ type: tail, offsetTicks: 1 }))],
                minScale: 0, maxScale: null,
            },
            applyWay: "MELEE", select,
            onRelease(state) { log.push("release"); return state; },
            output(state, host, self, action, segmentIndex) {
                assert.equal(self.state.clock.nextTrigger, segmentIndex + 1);
                log.push(segmentIndex);
                return output(state, host, self);
            },
            afterOutput(state) { log.push("after"); return state; },
        });
        const { state: initial, source, execution } = begin(program, 1);
        let state = update(initial, source, units.setHook(actions.beforeRelease, {
            id: "before", priority: 0,
            invoke(state) { log.push("before"); return { state, value: { type: "CONTINUE" } }; },
        }));
        state = update(state, source, units.setHook(actions.released, {
            id: "released", priority: 0,
            invoke(state) {
                log.push("released");
                assert.equal(state.events.filter(event => event.type === "ACTION_RELEASED").length, log.filter(x => x === "released").length);
                return { state, value: undefined };
            },
        }));
        state = runTo(state, execution, 1);
        const full = index => ["before", "release", "released", index, "after"];
        assert.deepEqual(log, tail === "RELEASE" ? [...full(0), ...full(1), ...full(2)] : [...full(0), 1, 2]);
        assert.equal(get(state, 1).vitality.health.hp, 79);
        assert.equal(execution.get(state).state.clock.timing.finishAtTick, 2);
        assert.equal(execution.get(runTo(state, execution, 2)), undefined);
    }
});

test("cancelling a due segment prevents the rest of the same-tick sequence", () => {
    for (const stage of ["beforeRelease", "released", "output", "afterOutput"]) {
        const log = [];
        const program = create({
            id: "interrupted-multi", tags: [ATTACK_BEHAVIOR], period: { type: "ATTACK_SPEED" },
            timing: {
                type: "SCALED", beginTicks: 0, durationTicks: 1,
                triggers: Array.from({ length: 3 }, () => ({ type: "RELEASE", offsetTicks: 1 })),
                minScale: 0, maxScale: null,
            },
            applyWay: "MELEE", select,
            output(state, host, self, action, index) {
                log.push(index);
                return stage === "output" ? actions.cancel(state, actions.ref(self), "INTERRUPTED") : state;
            },
            afterOutput(state, host, self) {
                log.push("after");
                return stage === "afterOutput" ? actions.cancel(state, actions.ref(self), "INTERRUPTED") : state;
            },
        });
        const { state: initial, source, execution } = begin(program, 1);
        let state = initial;
        if (stage === "beforeRelease" || stage === "released") {
            state = update(state, source, units.setHook(actions[stage], {
                id: "cancel", priority: 0,
                invoke(state, { execution }) {
                    return { state: actions.cancel(state, execution, "INTERRUPTED"),
                        value: stage === "beforeRelease" ? { type: "CONTINUE" } : undefined };
                },
            }));
        }
        state = runTo(state, execution, 1);
        assert.equal(execution.get(state), undefined);
        assert.deepEqual(log, stage === "output" ? [0] : stage === "afterOutput" ? [0, "after"] : []);
    }
});
