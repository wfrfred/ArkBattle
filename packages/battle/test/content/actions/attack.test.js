// Contract: [action](../../../../../docs/architecture/action.md#8-普通攻击释放-hook-与移动), [Content Event](../../../../../docs/architecture/event.md#content-event).
import { attribute, vitality } from "../../helpers/attribute.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { Hooks } from "../../../dist/core/hook.js";
import * as rng from "../../../dist/core/battle/rng.js";
import { create, createPrepared, createRelease, faceTarget, roundHit } from "../../../dist/content/common/actions/attack.js";
import { attackStarted } from "../../../dist/content/common/actions/event.js";
import { isContentEvent } from "../../../dist/core/battle/index.js";
import { hasTargetable } from "../../../dist/core/unit/capability/targetable/capability.js";
import * as units from "../../../dist/core/unit/index.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import { battle as createBattle } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";
import { target } from "../../helpers/scenario.js";
import { normal as normalSite } from "../../../dist/content/terrain/condition.js";
import * as facing from "../../../dist/core/unit/capability/facing/index.js";
import { actionCapability } from "../../helpers/actions.js";
import { setSpeedContribution } from "../../../dist/core/unit/capability/action/index.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import { setHitRateContribution, removeHitRateContribution } from "../../../dist/core/unit/capability/offense/index.js";
import { update } from "../../../dist/core/unit/operations.js";
import { damage, parameters } from "../../helpers/vitality.js";


function setup(action, count = 0) {
    const base = { vitality: vitality(100), targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] } };
    const actor = spawn(createBattle([], { rows: 1, columns: 32, siteCondition: normalSite, rngState: 0 }), {
        ...base, id: "source", hooks: Hooks.empty(), side: { value: "ALLY" }, presence: {},
        offense: { attack: attribute(10) }, layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } }, action,
    }, [0, 0]);
    let state = actor.state;
    const targets = [];
    for (let i = 1; i <= count; i++) {
        const enemy = target(state, [i, 0], base);
        state = enemy.state;
        targets.push(enemy.ref);
    }
    return { state, source: actor.ref, targets };
}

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
        state = damage(state, { source, target, applyWay: "MELEE", attackHit: roundHit(self.state.round), parameters: parameters(7, "TRUE") }).state;
    }
    return state;
}

test("an attack turns once at its started program, before output, without turning again on release", () => {
    let receiver;
    const program = create({
        id: "facing-attack", normalAttack: true, hitType: null, period: { type: "FIXED", ticks: 10 }, timing: { type: "FIXED", durationTicks: 3, triggers: [{ type: "RELEASE", offsetTicks: 2 }] },
        applyWay: "MELEE", onStart: faceTarget, output,
        select: state => ({ state, value: [receiver] }),
    });
    const attacker = spawn(createBattle(), { id: "attacker", hooks: Hooks.empty(), facing: { restrictions: [] },
        action: actionCapability(program),
    }, [3, 1], { facing: { direction: "RIGHT" } });
    const spawned = spawn(attacker.state, { id: "target", hooks: Hooks.empty(), vitality: vitality(100) }, [1, 1]);
    receiver = spawned.ref;
    const host = attacker.ref;
    let state = spawned.state;
    const started = actions.start(state, actions.ref(host.get(state).action.actions.get(program)));
    assert.notEqual(started.value, null);
    assert.equal(host.get(started.state).facing.direction, "RIGHT");
    state = actions.advance(started.state, started.value);
    assert.equal(host.get(state).facing.direction, "LEFT");
    assert.equal(receiver.get(state).vitality.health.hp, 100);

    state = update({ ...state, tick: 1 }, host, setSpeedContribution({
        id: "haste", group: null, value: [modifier({ addition: 100 })],
    }));
    state = facing.turn(state, host, "RIGHT");
    state = actions.advance({ ...state, tick: 1 }, started.value);
    assert.equal(host.get(state).facing.direction, "RIGHT");
    state = actions.advance({ ...state, tick: 2 }, started.value);
    assert.equal(host.get(state).facing.direction, "RIGHT");
    assert.equal(receiver.get(state).vitality.health.hp, 93);
    assert.notEqual(started.value.get(state), undefined);
    state = actions.advance({ ...state, tick: 3 }, started.value);
    assert.equal(started.value.get(state), undefined);
});

test("prepared attack preserves selection state and the selected targets receive output", () => {
    const selectTwo = (state, source) => select(state, source, 2);
    const action = createPrepared({
        id: "random-attack", normalAttack: true, period: { type: "FIXED", ticks: 10 },
        applyWay: "MELEE", output,
        initialize: state => ({ state, value: {} }),
        prepare(state, source) {
            const selected = selectTwo(state, source);
            return { state: selected.state, value: {
                timing: { type: "FIXED", durationTicks: 3, triggers: [{ type: "RELEASE", offsetTicks: 3 }] },
                targets: selected.value, data: {}, hitType: null,
            } };
        },
    });
    const { source, targets, state: initial } = setup(actionCapability(action), 3);
    const selected = selectTwo(initial, source);
    const started = actions.start(initial, actions.ref(source.get(initial).action.actions.get(action)));

    assert.notEqual(started.value, null);
    assert.equal(started.state.execution.rngState, selected.state.execution.rngState);
    let state = actions.advance(started.state, started.value);
    const start = state.events.find(event => isContentEvent(event, attackStarted)).payload;
    assert.equal(start.execution, started.value);
    assert.equal(start.target, selected.value[0]);
    assert.equal(start.beginUntilTick, null);
    assert.equal(start.timeFactor, 1);
    state = actions.advance({ ...state, tick: 3 }, started.value);
    assert.deepEqual(targets.map(ref => ref.get(state).vitality.health.hp),
        targets.map(ref => selected.value.includes(ref) ? 93 : 100));
});

test("prepared attack rejects an empty round without losing preparation state", () => {
    const action = createPrepared({
        id: "empty-round", normalAttack: true, period: { type: "FIXED", ticks: 10 },
        applyWay: "MELEE", output,
        initialize: state => ({ state, value: {} }),
        prepare(state, source) {
            return {
                state: select(state, source).state,
                value: { timing: { type: "FIXED", durationTicks: 3, triggers: [{ type: "RELEASE", offsetTicks: 3 }] },
                    targets: [], data: {}, hitType: null },
            };
        },
    });
    const { source, state: initial } = setup(actionCapability(action), 2);
    const selected = select(initial, source);
    const started = actions.start(initial, actions.ref(source.get(initial).action.actions.get(action)));
    assert.equal(started.value, null);
    assert.equal(started.state.execution.rngState, selected.state.execution.rngState);
});

test("a release-only program needs no locked target but still runs the release pipeline", () => {
    const log = [];
    const action = createRelease({
        id: "targetless-release", normalAttack: false, period: { type: "FIXED", ticks: 10 },
        applyWay: "NONE",
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {
            timing: { type: "FIXED", durationTicks: 0, triggers: [{ type: "RELEASE", offsetTicks: 0 }] },
            data: { hits: 1 }, hitType: null,
        } }),
        output(state, _host, self) {
            log.push(self.state.round.data.hits);
            return state;
        },
    });
    const { source, state: initial } = setup(actionCapability(action));
    const ready = update(initial, source, units.setHook(actions.combatStarted, {
        id: "start", priority: 0,
        invoke(state, { execution }) {
            log.push(roundHit(execution.get(state).state.round));
            return { state, value: undefined };
        },
    }));
    const started = actions.start(ready, actions.ref(source.get(ready).action.actions.get(action)));
    assert.notEqual(started.value, null);
    assert.deepEqual(log, ["HIT"]);
    const state = actions.advance(started.state, started.value);
    assert.deepEqual(log, ["HIT", 1]);
    assert.equal(state.events.filter(event => event.type === "ACTION_RELEASED").length, 1);
    assert.equal(state.events.some(event => isContentEvent(event, attackStarted)), false);
    assert.equal(started.value.get(state), undefined);
});

function timedProgram(timing) {
    return create({
        id: "timed-attack", normalAttack: true, hitType: null, period: { type: "ATTACK_SPEED" }, timing,
        applyWay: "MELEE", select, output,
    });
}

function begin(program, intervalTicks = 30, speed = 100) {
    const { source, targets: [target], state } = setup({
        ...actionCapability(program), interval: attribute(intervalTicks), speed: attribute(speed, 20),
    }, 1);
    const reference = actions.ref(source.get(state).action.actions.get(program));
    const started = actions.start(state, reference);
    assert.notEqual(started.value, null);
    return { source, target, reference, execution: started.value, state: actions.advance(started.state, started.value) };
}

function runTo(state, execution, untilTick) {
    for (let tick = state.tick + 1; tick <= untilTick; tick++) {
        state = actions.advance({ ...state, tick }, execution);
    }
    return state;
}

test("a registered attack samples once before its first advance and shares the result across the round", () => {
    let targets;
    let reject = true;
    const program = createPrepared({
        id: "sampled-attack", normalAttack: true, applyWay: "MELEE",
        period: { type: "FIXED", ticks: 4 },
        initialize: state => ({ state, value: {} }),
        prepare(state, host) {
            if (reject) {
                state = update(state, host, actions.setRestriction({
                    id: "reject-after-prepare", group: null, value: { allows: () => false },
                }));
            }
            return { state, value: {
                timing: { type: "FIXED", durationTicks: 3, triggers: [
                    { type: "RELEASE", offsetTicks: 1 },
                    { type: "OUTPUT", offsetTicks: 2 },
                ] },
                targets, data: {}, hitType: "PHYSICAL",
            } };
        },
        output,
    });
    const fixture = setup(actionCapability(program), 2);
    targets = fixture.targets;
    const source = fixture.source;
    let state = update(fixture.state, source, setHitRateContribution("PHYSICAL", {
        id: "miss", group: null, value: [modifier({ finalScaler: 0 })],
    }));
    const starts = [];
    state = update(state, source, units.setHook(actions.combatStarted, {
        id: "observe-sample", priority: 0,
        invoke(state, { execution }) {
            starts.push([execution, roundHit(execution.get(state).state.round)]);
            return { state, value: undefined };
        },
    }));
    const reference = actions.ref(source.get(state).action.actions.get(program));
    const rejected = actions.start(state, reference);
    assert.equal(rejected.value, null);
    assert.equal(rejected.state.execution.rngState, state.execution.rngState);
    assert.deepEqual(starts, []);

    reject = false;
    state = update(rejected.state, source, actions.removeRestriction("reject-after-prepare"));
    const started = actions.start(state, reference);
    assert.deepEqual(starts, [[started.value, "HIT_FAILED"]]);
    const sampledSeed = rng.next(state).state.execution.rngState;
    assert.equal(started.state.execution.rngState, sampledSeed);

    state = update(started.state, source, removeHitRateContribution("PHYSICAL", "miss"));
    state = runTo(state, started.value, 3);
    assert.deepEqual(targets.map(target => target.get(state).vitality.health.hp), [100, 100]);
    assert.equal(state.execution.rngState, sampledSeed);

    const next = actions.start({ ...state, tick: 4 }, reference);
    state = runTo(next.state, next.value, 7);
    assert.deepEqual(starts, [[started.value, "HIT_FAILED"], [next.value, "HIT"]]);
    assert.deepEqual(targets.map(target => target.get(state).vitality.health.hp), [86, 86]);
});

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
        assert.equal(started.target.get(state).vitality.health.hp, 100);
        assert.equal(started.reference.get(state).cooldown.readyAtTick, ready);
        state = runTo(state, started.execution, release);
        assert.equal(started.target.get(state).vitality.health.hp, 93);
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
    assert.equal(started.target.get(state).vitality.health.hp, 100);
    state = runTo(state, started.execution, 12);
    assert.equal(started.target.get(state).vitality.health.hp, 93);
    state = runTo(state, started.execution, 29);
    assert.notEqual(started.execution.get(state), undefined);
    state = runTo(state, started.execution, 30);
    assert.equal(started.execution.get(state), undefined);

    const second = actions.start(state, started.reference);
    state = actions.advance(second.state, second.value);
    state = runTo(state, second.value, 35);
    assert.equal(started.target.get(state).vitality.health.hp, 93);
    state = runTo(state, second.value, 36);
    assert.equal(started.target.get(state).vitality.health.hp, 86);
    state = runTo(state, second.value, 44);
    assert.notEqual(second.value.get(state), undefined);
    state = runTo(state, second.value, 45);
    assert.equal(second.value.get(state), undefined);
});

test("all due triggers drain in order, and only RELEASE runs the complete release pipeline", () => {
    for (const tail of ["RELEASE", "OUTPUT"]) {
        const log = [];
        const program = create({
            id: "multi-attack", normalAttack: true, hitType: null, period: { type: "ATTACK_SPEED" },
            timing: {
                type: "SCALED", beginTicks: 0, durationTicks: 1,
                triggers: ["RELEASE", tail].map(type => ({ type, offsetTicks: 1 })),
                minScale: 0, maxScale: null,
            },
            applyWay: "MELEE", select,
            onRelease(state) { log.push("release"); return state; },
            output(state, host, self, action, segmentIndex) {
                log.push(segmentIndex);
                return output(state, host, self);
            },
            afterOutput(state) { log.push("after"); return state; },
        });
        const { state: initial, source, target, execution } = begin(program, 1);
        let state = update(initial, source, units.setHook(actions.beforeRelease, {
            id: "before", priority: 0,
            invoke(state) { log.push("before"); return { state, value: undefined }; },
        }));
        state = update(state, source, units.setHook(actions.releaseAttempt, {
            id: "attempt", priority: 0,
            invoke(state) { log.push("attempt"); return { state, value: undefined }; },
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
        const full = index => ["before", "attempt", "release", "released", index, "after"];
        assert.deepEqual(log, tail === "RELEASE" ? [...full(0), ...full(1)] : [...full(0), 1]);
        assert.equal(target.get(state).vitality.health.hp, 86);
        assert.notEqual(execution.get(state), undefined);
        assert.equal(execution.get(runTo(state, execution, 2)), undefined);
    }
});

test("cancelling a due segment prevents the rest of the same-tick sequence", () => {
    for (const [stage, expected] of [
        ["beforeRelease", ["beforeRelease"]],
        ["releaseAttempt", ["beforeRelease", "releaseAttempt"]],
        ["released", ["beforeRelease", "releaseAttempt", "onRelease", "released"]],
        ["output", ["beforeRelease", "releaseAttempt", "onRelease", "released", 0]],
    ]) {
        const log = [];
        const program = create({
            id: "interrupted-multi", normalAttack: true, hitType: null, period: { type: "ATTACK_SPEED" },
            timing: {
                type: "SCALED", beginTicks: 0, durationTicks: 1,
                triggers: Array.from({ length: 2 }, () => ({ type: "RELEASE", offsetTicks: 1 })),
                minScale: 0, maxScale: null,
            },
            applyWay: "MELEE", select,
            onRelease(state) { log.push("onRelease"); return state; },
            output(state, host, self, action, index) {
                log.push(index);
                return stage === "output" ? actions.cancel(state, actions.ref(self), "INTERRUPTED") : state;
            },
            afterOutput() { assert.fail("continued after cancellation"); },
        });
        const { state: initial, source, execution } = begin(program, 1);
        let state = initial;
        for (const phase of ["beforeRelease", "releaseAttempt", "released"]) {
            state = update(state, source, units.setHook(actions[phase], {
                id: "observe", priority: 1,
                invoke(state, { execution }) {
                    log.push(phase);
                    if (phase === stage) state = actions.cancel(state, execution, "INTERRUPTED");
                    return { state, value: undefined };
                },
            }));
            if (phase === stage) {
                state = update(state, source, units.setHook(actions[phase], {
                    id: "late", priority: 0,
                    invoke() { assert.fail(`continued ${stage} after cancellation`); },
                }));
            }
        }
        state = runTo(state, execution, 1);
        const released = expected.includes("released");
        assert.equal(state.events.filter(event => event.type === "ACTION_RELEASED").length, released ? 1 : 0);
        assert.equal(execution.get(state), undefined);
        assert.deepEqual(log, expected);
    }
});

test("beforeRelease can register a listener for the same release attempt", () => {
    const program = timedProgram({
        type: "FIXED", durationTicks: 1,
        triggers: [{ type: "RELEASE", offsetTicks: 1 }],
    });
    const { state: initial, source, execution } = begin(program);
    let attempts = 0;
    const ready = update(initial, source, units.setHook(actions.beforeRelease, {
        id: "edit", priority: 0,
        invoke(state) {
            state = update(state, source, units.setHook(actions.releaseAttempt, {
                id: "attempt", priority: 0,
                invoke(state) { attempts++; return { state, value: undefined }; },
            }));
            return { state, value: undefined };
        },
    }));
    runTo(ready, execution, 1);
    assert.equal(attempts, 1);
});

test("restarting during combatStarted stops the old dispatch even with an active replacement", () => {
    const program = timedProgram({
        type: "FIXED", durationTicks: 1, triggers: [{ type: "RELEASE", offsetTicks: 1 }],
    });
    const { state: initial, source } = setup(actionCapability(program), 1);
    const action = actions.ref(source.get(initial).action.actions.get(program));
    const seen = [];
    const ready = update(initial, source, units.compose(
        units.setHook(actions.combatStarted, {
            id: "restart", priority: 1,
            invoke(state, { execution }) {
                state = update(state, source, units.removeHook(actions.combatStarted, "restart"));
                state = actions.cancel(state, execution, "INTERRUPTED");
                const next = actions.start(actions.clearCooldown(state, action), action);
                assert.notEqual(next.value, null);
                return { state: next.state, value: undefined };
            },
        }),
        units.setHook(actions.combatStarted, {
            id: "observe", priority: 0,
            invoke(state, { execution }) {
                seen.push(execution);
                return { state, value: undefined };
            },
        }),
    ));
    const started = actions.start(ready, action);
    assert.equal(started.value.get(started.state), undefined);
    const replacement = actions.ref(action.get(started.state).execution);
    assert.deepEqual(seen, [replacement]);
});
