// Contract: [action](../../../docs/architecture/action.md#8-普通攻击释放-hook-与移动).
import { attribute, vitality } from "../../helpers/attribute.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { Hooks } from "../../../dist/core/hook.js";
import * as rng from "../../../dist/core/battle/rng.js";
import { topK } from "../../../dist/core/common/collection/order.js";
import { create, createPrepared, createRelease, faceTarget, roundHit } from "../../../dist/content/common/actions/attack.js";
import { attackStarted } from "../../../dist/content/common/actions/event.js";
import { isContentEvent } from "../../../dist/core/battle/index.js";
import * as targeting from "../../../dist/core/battle/targeting/index.js";
import { hasTargetable } from "../../../dist/core/unit/capability/targetable/capability.js";
import * as units from "../../../dist/core/unit/index.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import * as hpDamage from "../../../dist/core/battle/resource/hp/damage/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import { healFree } from "../../../dist/core/effects/protection/index.js";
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
import * as healing from "../../../dist/core/battle/resource/hp/healing/index.js";
import { effectInitial } from "../../helpers/effect.js";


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
    assert.deepEqual(state.events.find(event => isContentEvent(event, attackStarted)).payload, {
        sourceUnitId: source.id,
        targetUnitId: selected.value[0].id,
    });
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

test("bound healing keeps its receivers when a later selection restriction would choose another patient", () => {
    const patient = {
        id: "patient", hooks: Hooks.empty(), targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] },
        vitality: vitality(100), side: { value: "ALLY" }, profession: { base: "GUARD", sub: "DREADNOUGHT", extra: [] }, tags: { groups: [], filters: [] },
    };
    const recipients = (state, source) => ({
        state,
        value: topK(units.all(state).filter(hasTargetable)
            .filter(targeting.healing(source.get(state))(state))
            .filter(target => target.ref !== source), 1, targeting.hpRatio).map(units.ref),
    });
    const program = createPrepared({
        id: "bound-healing", normalAttack: true, period: { type: "FIXED", ticks: 1 }, applyWay: "NONE",
        initialize: state => ({ state, value: {} }),
        prepare(state, source) {
            const selected = recipients(state, source);
            return {
                state: effects.install(selected.state, selected.value[0], healFree, effectInitial).state,
                value: { timing: { type: "FIXED", durationTicks: 0, triggers: [{ type: "RELEASE", offsetTicks: 0 }] },
                    targets: selected.value, data: {}, hitType: null },
            };
        },
        output(state, source, self) {
            for (const target of self.state.round.targets) {
                for (const power of [20, 5]) {
                    const request = { source, target, parameters: { power, multiplier: 1 } };
                    state = healing.heal(state, request).state;
                }
            }
            return state;
        },
    });
    const medic = spawn(createBattle(), { ...patient, id: "medic", action: actionCapability(program) }, [1, 1]);
    const first = spawn(medic.state, patient, [2, 1]);
    const second = spawn(first.state, patient, [3, 1]);
    let state = second.state;
    const source = medic.ref;
    assert.equal(actions.resolveApplyWay(source.get(state)), "NONE");
    assert.equal(actions.resolveApplyWay(first.ref.get(state)), "NONE");
    for (const [target, amount] of [[first.ref, 70], [second.ref, 60]]) {
        const request = {
            source: null, target, attackHit: null,
            attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", hitRecovery: true, killer: null, parameters: { type: "TRUE", attack: { power: amount, multiplier: 1, addition: 0 } },
        };
        state = hpDamage.deal(state, request).state;
    }
    const [selected] = recipients(state, source).value;
    assert.equal(selected, first.ref);
    const started = actions.start(state, actions.ref(source.get(state).action.actions.get(program)));
    assert.notEqual(started.value, null);
    assert.deepEqual(recipients(started.state, source).value, [second.ref]);
    state = actions.advance(started.state, started.value);
    assert.equal(first.ref.get(state).vitality.health.hp, 55);
    assert.equal(second.ref.get(state).vitality.health.hp, 40);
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
    assert.equal(roundHit(started.value.get(started.state).state.round), "HIT_FAILED");

    state = update(started.state, source, removeHitRateContribution("PHYSICAL", "miss"));
    state = runTo(state, started.value, 3);
    assert.deepEqual(targets.map(target => target.get(state).vitality.health.hp), [100, 100]);
    assert.equal(state.execution.rngState, sampledSeed);

    const next = actions.start({ ...state, tick: 4 }, reference);
    assert.equal(roundHit(next.value.get(next.state).state.round), "HIT");
    state = runTo(next.state, next.value, 7);
    assert.deepEqual(starts, [[started.value, "HIT_FAILED"], [next.value, "HIT"]]);
    assert.deepEqual(targets.map(target => target.get(state).vitality.health.hp), [86, 86]);
    assert.equal(state.execution.rngState, sampledSeed);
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
                triggers: [{ type: "RELEASE", offsetTicks: 1 }, ...[0, 1].map(() => ({ type: tail, offsetTicks: 1 }))],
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
        assert.deepEqual(log, tail === "RELEASE" ? [...full(0), ...full(1), ...full(2)] : [...full(0), 1, 2]);
        assert.equal(target.get(state).vitality.health.hp, 79);
        assert.notEqual(execution.get(state), undefined);
        assert.equal(execution.get(runTo(state, execution, 2)), undefined);
    }
});

test("cancelling a due segment prevents the rest of the same-tick sequence", () => {
    for (const stage of ["beforeRelease", "releaseAttempt", "onRelease", "released", "output", "afterOutput"]) {
        const log = [];
        const program = create({
            id: "interrupted-multi", normalAttack: true, hitType: null, period: { type: "ATTACK_SPEED" },
            timing: {
                type: "SCALED", beginTicks: 0, durationTicks: 1,
                triggers: Array.from({ length: 3 }, () => ({ type: "RELEASE", offsetTicks: 1 })),
                minScale: 0, maxScale: null,
            },
            applyWay: "MELEE", select,
            onRelease(state, host, self) {
                return stage === "onRelease" ? actions.cancel(state, actions.ref(self), "INTERRUPTED") : state;
            },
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
        if (["beforeRelease", "releaseAttempt", "released"].includes(stage)) {
            state = update(state, source, units.setHook(actions[stage], {
                id: "cancel", priority: 1,
                invoke(state, { execution }) {
                    return { state: actions.cancel(state, execution, "INTERRUPTED"), value: undefined };
                },
            }));
            state = update(state, source, units.setHook(actions[stage], {
                id: "late", priority: 0,
                invoke() { assert.fail(`continued ${stage} after cancellation`); },
            }));
        }
        state = runTo(state, execution, 1);
        const released = ["released", "output", "afterOutput"].includes(stage);
        assert.equal(state.events.filter(event => event.type === "ACTION_RELEASED").length, released ? 1 : 0);
        assert.equal(execution.get(state), undefined);
        assert.deepEqual(log, stage === "output" ? [0] : stage === "afterOutput" ? [0, "after"] : []);
    }
});

test("each release phase snapshots its own candidates and resolves remaining IDs live", () => {
    const program = timedProgram({
        type: "FIXED", durationTicks: 1,
        triggers: [{ type: "RELEASE", offsetTicks: 1 }, { type: "RELEASE", offsetTicks: 1 }],
    });
    const { state: initial, source, execution } = begin(program);
    const log = [];
    const observe = id => ({
        id, priority: 0,
        invoke(state) { log.push(id); return { state, value: undefined }; },
    });
    let state = update(initial, source, units.compose(
        units.setHook(actions.beforeRelease, {
            id: "edit", priority: 1,
            invoke(state) {
                log.push("edit");
                state = update(state, source, units.compose(
                    units.removeHook(actions.beforeRelease, "edit"),
                    units.removeHook(actions.beforeRelease, "skip"),
                    units.setHook(actions.beforeRelease, observe("next-release")),
                    units.removeHook(actions.releaseAttempt, "removed"),
                    units.setHook(actions.releaseAttempt, observe("attempt")),
                ));
                return { state, value: undefined };
            },
        }),
        units.setHook(actions.beforeRelease, observe("skip")),
        units.setHook(actions.releaseAttempt, observe("removed")),
    ));
    state = runTo(state, execution, 1);
    assert.deepEqual(log, ["edit", "attempt", "next-release", "attempt"]);
    assert.equal(state.events.filter(event => event.type === "ACTION_RELEASED").length, 2);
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
    assert.equal(actions.advance(started.state, started.value), started.state);
});
