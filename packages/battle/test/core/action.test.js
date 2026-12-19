// Contract: [action](../../../../docs/architecture/action.md).
import { available, defer } from "../../dist/core/lifetime/index.js";
import { Hooks } from "../../dist/core/hook.js";
import test from "node:test";
import assert from "node:assert/strict";
import { battle, get } from "../helpers/battle.js";
import { spawn } from "../helpers/unit.js";
import * as units from "../../dist/core/unit/index.js";
import * as actions from "../../dist/core/unit/capability/action/index.js";
import { create as modifier } from "../../dist/core/common/modifier.js";
import * as rng from "../../dist/core/common/rng.js";
import * as battleRng from "../../dist/core/battle/rng.js";
import { attribute, vitality } from "../helpers/attribute.js";
import { actionCapability } from "../helpers/actions.js";
import { update } from "../../dist/core/unit/operations.js";
import { step, isContentEvent } from "../../dist/core/battle/index.js";
import { create as attack, roundHit } from "../../dist/content/common/actions/attack.js";
import { attackStarted } from "../../dist/content/common/actions/event.js";
import { damage, parameters } from "../helpers/vitality.js";
import * as presence from "../../dist/core/unit/capability/presence/index.js";
import { lossCommitted } from "../../dist/core/unit/capability/vitality/index.js";

test("capabilities initialize declared programs in order and carry their battle state forward", () => {
    const seed = 7;
    const initialize = (state) => {
        const { state: next, value: sample } = battleRng.next(state);
        return { state: next, value: { sample } };
    };
    const first = {
        id: "first",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 1 },
        initialize,
        prepare: (state) => ({ state, value: null }),
        onTick: state => state,
    };
    const second = { ...first, id: "second" };
    const skill = { id: "skill", initialize, sp: null, activation: null };
    const definition = {
        id: "actor",
        hooks: Hooks.empty(),
        action: { ...actionCapability(first, second), engagementAttack: first.id },
        skill: { definition: skill },
    };
    const state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }], { rngState: seed });
    const host = units.ref(get(state, 0));
    const firstDraw = rng.next(seed);
    const secondDraw = rng.next(firstDraw.state);
    const skillDraw = rng.next(secondDraw.state);

    assert.equal(host.get(state).definition.action.engagementAttack, first.id);
    assert.equal(host.get(state).action.actions.get(first).state.sample, firstDraw.value);
    assert.equal(host.get(state).action.actions.get(second).state.sample, secondDraw.value);
    assert.equal(host.get(state).skill.state.sample, skillDraw.value);
    assert.equal(state.execution.rngState, skillDraw.state);
});

test("engagement binding must identify a declared Action", () => {
    const program = {
        id: "engagement", normalAttack: false, applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: state => state,
    };
    const spawn = engagementAttack => battle([{
        definition: { id: "actor", hooks: Hooks.empty(), action: { ...actionCapability(program), engagementAttack } },
        hooks: Hooks.empty(), initial: {}, position: [1, 1],
    }]);
    assert.throws(() => spawn("missing"), /engagement/i);
});

test("onStart runs after publication and lifetime registration, even when it synchronously cancels", () => {
    let created;
    const program = {
        id: "startup", normalAttack: false, applyWay: "NONE",
        period: { type: "FIXED", ticks: 5 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onStart(state, _host, self, action) {
            created = actions.ref(self);
            assert.equal(created.get(state), self);
            assert.equal(action.get(state).execution, self);
            assert.equal(action.get(state).cooldown.readyAtTick, state.tick + 5);
            assert.equal(available(state, created), true);
            return actions.cancel(state, created, "INTERRUPTED");
        },
        onTick: state => state,
        onEnd(state, _host, self, _action, end) {
            assert.equal(self.lifecycle, "ENDING");
            assert.deepEqual(end, { type: "CANCELLED", reason: "INTERRUPTED" });
            return state;
        },
    };
    const definition = { id: "actor", hooks: Hooks.empty(), action: actionCapability(program) };
    const state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const action = actions.ref(get(state, 0).action.actions.get(program));
    const started = actions.start(state, action);
    assert.equal(started.value, created, "the result records the creation, not continued activity");
    assert.equal(created.get(started.state), undefined);
    assert.equal(available(started.state, created), false);
});

test("prepare can reject without allocating a round; ending preserves the latest persistent state", () => {
    const program = {
        id: "two-tick-action",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: { attempts: 0, ended: [] } }),
        prepare(state, source, self) {
            const attempts = self.state.attempts + 1;
            state = actions.setState(state, actions.ref(self), {
                ...self.state,
                attempts,
            });
            return { state, value: attempts === 1 ? null : { advances: 0 } };
        },
        onTick(state, source, self) {
            const advances = self.state.advances + 1;
            const reference = actions.ref(self);
            state = actions.setExecutionState(state, reference, { advances });
            return advances === 2 ? actions.finish(state, reference) : state;
        },
        onEnd(state, source, self, action, end) {
            const reference = actions.ref(self);
            state = actions.setExecutionState(state, reference, {
                ...self.state,
                cleaned: true,
            });
            const current = reference.get(state);
            assert.equal(current.lifecycle, "ENDING");
            assert.equal(current.state.cleaned, true);
            assert.equal(actions.hasExecution(state, source, program.id), true);
            const { state: persistent } = action.get(state);
            return actions.setState(state, action, {
                ...persistent,
                ended: [...persistent.ended, { end, advances: current.state.advances }],
            });
        },
    };
    const definition = {
        id: "actor",
        hooks: Hooks.empty(),
        action: actionCapability(program),
    };
    let state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const source = units.ref(get(state, 0));
    const reference = actions.ref(source.get(state).action.actions.get(program));

    assert.equal(actions.canStart(state, reference), true, "prepare may still reject");
    assert.equal(reference.get(state).state.attempts, 0);
    const rejected = actions.start(state, reference);
    state = rejected.state;
    assert.equal(rejected.value, null);
    assert.equal(reference.get(state).state.attempts, 1);

    const started = actions.start(state, reference);
    state = started.state;
    assert.notEqual(started.value, null);
    assert.equal(actions.start(state, reference).value, null);
    state = actions.advance(state, started.value);
    state = actions.advance({ ...state, tick: 1 }, started.value);
    assert.equal(reference.get(state).execution, null);
    assert.equal(actions.hasExecution(state, source, program.id), false);
    assert.throws(() => actions.setExecutionState(state, started.value, { advances: 0 }), RangeError);
    assert.deepEqual(reference.get(state).state, {
        attempts: 2,
        ended: [{ end: { type: "FINISHED" }, advances: 2 }],
    });

    const next = actions.start(state, reference);
    state = actions.cancel(next.state, started.value, "OLD_ROUND");
    assert.equal(next.value.get(state).lifecycle, "ACTIVE");
    state = actions.cancel(state, next.value, "STOPPED");
    assert.deepEqual(reference.get(state).state.ended[1], {
        end: { type: "CANCELLED", reason: "STOPPED" },
        advances: 0,
    });
});

test("filtered cancellation uses the original execution order and current definitions and host facts", () => {
    const createProgram = (id, normalAttack) => ({
        id, normalAttack, applyWay: "NONE", period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: { eligible: false } }),
        prepare: state => ({ state, value: {} }),
        onTick: state => state,
    });
    const later = createProgram("later", true);
    const other = createProgram("other", false);
    const replaced = createProgram("replaced", true);
    const fresh = createProgram("fresh", true);
    let restarted;
    let added;
    const first = {
        ...createProgram("first", true),
        onEnd(state, source) {
            state = actions.cancelForUnit(state, source, "REPLACED", (_state, context) => {
                assert.notEqual(context.definition, first, "an ending round is not a candidate");
                return context.definition === replaced;
            });
            return defer(state, current => {
                const startCurrent = (state, definition) =>
                    actions.start(state, actions.ref(source.get(state).action.actions.get(definition)));
                const replacement = startCurrent(current, replaced);
                restarted = replacement.value;
                const started = startCurrent(replacement.state, fresh);
                added = started.value;
                return actions.setState(started.state, actions.ref(source.get(started.state).action.actions.get(later)), {
                    eligible: true,
                });
            });
        },
    };
    const definition = {
        id: "actor", hooks: Hooks.empty(), action: actionCapability(later, other, replaced, fresh, first),
    };
    let state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const host = units.ref(get(state, 0));
    const started = [];
    for (const program of [first, replaced, other, later]) {
        const round = actions.start(state, actions.ref(host.get(state).action.actions.get(program)));
        state = round.state;
        assert.ok(round.value);
        started.push(round.value);
    }
    const inspected = [];
    state = actions.cancelForUnit(state, host, "FILTERED", (current, context) => {
        assert.equal(context.self, host.get(current));
        inspected.push(context.definition);
        return context.definition.normalAttack &&
            (context.definition === first || context.self.action.actions.get(context.definition).state.eligible);
    });
    assert.deepEqual(inspected, [first, other, later]);
    assert.equal(started[0].get(state), undefined);
    assert.equal(started[1].get(state), undefined);
    assert.equal(started[2].get(state).lifecycle, "ACTIVE");
    assert.equal(started[3].get(state), undefined);
    assert.equal(restarted.get(state).lifecycle, "ACTIVE");
    assert.equal(added.get(state).lifecycle, "ACTIVE");
});

test("action restriction observes the declared Definition before startup and after preparation", () => {
    const program = {
        id: "classified", normalAttack: true, applyWay: "NONE", period: { type: "FIXED", ticks: 5 },
        initialize: state => ({ state, value: { attempts: 0, prepared: false } }),
        prepare(state, _source, self) {
            const reference = actions.ref(self);
            const attempts = self.state.attempts + 1;
            state = actions.setState(state, reference, { attempts, prepared: attempts > 1 });
            return { state: attempts === 1 ? actions.resetCooldown(state, reference) : state, value: {} };
        },
        onTick: state => state,
    };
    const definition = {
        id: "actor", hooks: Hooks.empty(), action: actionCapability(program),
    };
    let state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const host = units.ref(get(state, 0));
    const reference = actions.ref(host.get(state).action.actions.get(program));
    const observations = [];
    state = update(state, host, actions.setRestriction({
        id: "normal-attack-gate", group: null,
        value: {
            allows(current, context) {
                assert.equal(context.self, host.get(current));
                assert.equal(context.definition, program);
                assert.ok(context.definition.normalAttack);
                const prepared = context.self.action.actions.get(context.definition).state.prepared;
                observations.push(prepared);
                return !prepared;
            },
        },
    }));
    const cooled = actions.start(state, reference);
    assert.equal(cooled.value, null);
    assert.equal(reference.get(cooled.state).state.attempts, 1);
    assert.equal(reference.get(cooled.state).execution, null);
    assert.equal(reference.get(cooled.state).cooldown.readyAtTick, state.tick + 5);
    assert.equal(actions.canStart(cooled.state, reference), false);
    assert.deepEqual(observations, [false], "cooldown rejects before the post-prepare restriction");

    state = actions.clearCooldown(cooled.state, reference);
    const result = actions.start(state, reference);
    assert.deepEqual(observations, [false, false, true]);
    assert.equal(result.value, null);
    assert.equal(reference.get(result.state).state.prepared, true);
    assert.equal(actions.canStart(result.state, reference), false);
    assert.deepEqual(actions.start(result.state, reference), { state: result.state, value: null });
});

test("canStart shares eligibility without preparing, allocating or changing State", () => {
    let prepared = 0;
    let checked = 0;
    const program = {
        id: "query", normalAttack: false, applyWay: "NONE", period: { type: "FIXED", ticks: 5 },
        initialize: state => ({ state, value: { attempts: 0 } }),
        prepare(state, _source, self) {
            prepared++;
            return { state: actions.setState(state, actions.ref(self), { attempts: self.state.attempts + 1 }), value: {} };
        },
        onTick: state => state,
        onEnd(state, _source, self, reference) {
            assert.equal(self.lifecycle, "ENDING");
            assert.equal(actions.canStart(state, reference), false);
            return state;
        },
    };
    const definition = {
        id: "actor", vitality: vitality(10), hooks: Hooks.empty(), action: actionCapability(program), presence: {},
    };
    const input = [{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }];
    let state = battle(input);
    const host = units.ref(get(state, 0));
    const reference = actions.ref(host.get(state).action.actions.get(program));
    state = update(state, host, actions.setRestriction({
        id: "observe", group: null, value: { allows() {
            checked++;
            return true;
        } },
    }));
    const assertRejected = (state, reference) => {
        assert.equal(actions.canStart(state, reference), false);
        assert.deepEqual(actions.start(state, reference), { state, value: null });
    };

    assertRejected(battle(input), reference);
    assertRejected(actions.resetCooldown(state, reference), reference);
    assert.equal(checked, 0);
    assertRejected(update(state, host, presence.disappear()), reference);
    const before = checked;

    assert.equal(actions.canStart(state, reference), true);
    assert.equal(actions.canStart(state, reference), true);
    assert.equal(checked, before + 2);
    assert.equal(prepared, 0);
    assert.equal(reference.get(state).execution, null);

    const started = actions.start(state, reference);
    assert.ok(started.value);
    assert.equal(prepared, 1);
    assert.equal(checked, before + 4);
    const readyButOccupied = actions.clearCooldown(started.state, reference);
    assertRejected(readyButOccupied, reference);
    assert.equal(checked, before + 4, "an occupied slot rejects before restrictions");
    state = actions.finish(readyButOccupied, started.value);
    assert.equal(checked, before + 4, "an ending slot is still occupied");
    assert.equal(actions.canStart(state, reference), true);
    assert.equal(prepared, 1);

    const observed = [];
    state = update(state, host, units.compose(units.setHook(lossCommitted, {
        id: "query-dead", priority: 0, invoke(state) {
            assert.equal(host.get(state).lifecycle, "ACTIVE");
            assert.equal(host.get(state).vitality.health.hp, 0);
            assertRejected(state, reference);
            observed.push("dead");
            return { state, value: undefined };
        },
    }), units.setHook(units.removing, {
        id: "query-ending", priority: 0, invoke(state) {
            assert.equal(host.get(state).lifecycle, "ENDING");
            assertRejected(state, reference);
            observed.push("ending");
            return { state, value: undefined };
        },
    })));
    state = damage(state, { attackHit: null, source: null, target: host, parameters: parameters(10, "TRUE") }).state;
    assert.deepEqual(observed, ["dead", "ending"]);
    assert.equal(reference.get(state), undefined);
    assertRejected(state, reference);
    assert.equal(prepared, 1);
});

test("attribute changes preserve independent attack cooldown progress and leave fixed cooldowns untouched", () => {
    const first = {
        id: "first", normalAttack: false, applyWay: "NONE", period: { type: "ATTACK_SPEED" },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: (state, source, self) => actions.finish(state, actions.ref(self)),
    };
    const second = { ...first, id: "second" };
    const fixed = { ...first, id: "fixed", period: { type: "FIXED", ticks: 20 } };
    let state = battle([{ definition: {
        id: "actor", hooks: Hooks.empty(), action: actionCapability(first, second, fixed),
    }, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const source = units.ref(get(state, 0));
    const references = [first, second, fixed].map(definition => actions.ref(source.get(state).action.actions.get(definition)));
    const startAt = (index, tick) => {
        const started = actions.start({ ...state, tick }, references[index]);
        state = actions.advance(started.state, started.value);
    };
    const ready = () => references.map(reference => reference.get(state).cooldown.readyAtTick);
    startAt(0, 0);
    startAt(1, 2);
    startAt(2, 2);
    assert.deepEqual(ready(), [10, 12, 22]);

    state = update({ ...state, tick: 4 }, source, actions.setSpeedContribution({
        id: "speed", group: null, value: [modifier({ addition: 100 })],
    }));
    assert.deepEqual(ready(), [7, 8, 22]);
    state = update({ ...state, tick: 5 }, source, actions.removeSpeedContribution("speed"));
    assert.deepEqual(ready(), [9, 11, 22]);
    state = update(state, source, units.compose(
        actions.setIntervalContribution({ id: "interval", group: null, value: [modifier({ addition: 10 })] }),
        actions.setSpeedContribution({ id: "speed", group: null, value: [modifier({ addition: 100 })] }),
    ));
    assert.deepEqual(ready(), [9, 11, 22]);

    state = update(state, source, actions.setSpeedRange({ min: 10, max: 10 }));
    assert.deepEqual(ready(), [85, 125, 22]);
    state = update(state, source, actions.clearSpeedRange());
    assert.deepEqual(ready(), [9, 11, 22]);
    state = update(state, source, actions.setIntervalRange({ min: 5, max: 5 }));
    assert.deepEqual(ready(), [6, 6.5, 22]);
    state = update(state, source, actions.clearIntervalRange());
    assert.deepEqual(ready(), [9, 11, 22]);
});

test("time rate resizes PERIOD cooldowns and advances DELTA cooldowns at the current rate", () => {
    const period = {
        id: "period", normalAttack: false, applyWay: "NONE",
        period: { type: "TIME_RATE", ticks: 20, mode: "PERIOD" },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: (state, source, self) => actions.finish(state, actions.ref(self)),
    };
    const delta = { ...period, id: "delta", period: { type: "TIME_RATE", ticks: 20, mode: "DELTA" } };
    const fixed = { ...period, id: "fixed", period: { type: "FIXED", ticks: 20 } };
    const attackSpeed = { ...period, id: "attack", period: { type: "ATTACK_SPEED" } };
    const programs = [period, delta, fixed, attackSpeed];
    let state = battle([{ definition: {
        id: "actor", hooks: Hooks.empty(), action: actionCapability(...programs),
    }, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const source = units.ref(get(state, 0));
    const references = programs.map(definition => actions.ref(source.get(state).action.actions.get(definition)));
    const [resized, scaled] = references;
    for (const reference of references) {
        const started = actions.start(state, reference);
        state = actions.advance(started.state, started.value);
    }
    const ready = () => references.map(reference => reference.get(state).cooldown.readyAtTick);
    assert.deepEqual(ready(), [20, 20, 20, 10]);

    state = update({ ...state, tick: 1 }, source, actions.setTimeRateContribution({
        id: "slow", group: null, value: [modifier({ addition: -0.5 })],
    }));
    assert.equal(resized.get(state).cooldown.periodTicks, 40);
    assert.equal(scaled.get(state).cooldown.periodTicks, 20);
    assert.deepEqual(ready(), [39, 39, 20, 10]);
    state = update({ ...state, tick: 3 }, source, units.compose(
        actions.removeTimeRateContribution("slow"),
        actions.setSpeedContribution({ id: "speed", group: null, value: [modifier({ addition: 100 })] }),
    ));
    assert.deepEqual(ready(), [21, 21, 20, 6.5]);

    state = update(state, source, actions.setTimeRateRange({ min: 0, max: 0 }));
    assert.equal(resized.get(state).cooldown.periodTicks, 20 / 0.03);
    assert.equal(scaled.get(state).cooldown.readyAtTick, Infinity);
    assert.equal(actions.canStart({ ...state, tick: 602 }, resized), false);
    state = { ...state, tick: 603 };
    assert.equal(actions.canStart(state, resized), true);
    assert.equal(actions.canStart(state, scaled), false);
    state = update(state, source, actions.clearTimeRateRange());
    assert.equal(actions.canStart({ ...state, tick: 620 }, scaled), false);
    state = { ...state, tick: 621 };
    assert.equal(actions.canStart(state, scaled), true);

    state = update(state, source, actions.setTimeRateRange({ min: 5, max: 5 }));
    state = actions.resetCooldown(actions.resetCooldown(state, resized), scaled);
    assert.equal(resized.get(state).cooldown.readyAtTick, 626);
    assert.equal(scaled.get(state).cooldown.readyAtTick, 625);
});

test("setCooldown transfers local time across clocks and preserves the receiving action's period", () => {
    const fixed = {
        id: "fixed", normalAttack: false, applyWay: "NONE", period: { type: "FIXED", ticks: 10 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: state => state,
    };
    const delta = { ...fixed, id: "delta", period: { type: "TIME_RATE", ticks: 20, mode: "DELTA" } };
    const other = { ...fixed, id: "other", period: { type: "FIXED", ticks: 30 } };
    const { state: initial, ref: host } = spawn(battle(), {
        id: "actor", hooks: Hooks.empty(), action: actionCapability(fixed, delta, other),
    }, [1, 1]);
    const [world, scaled, receiver] = [fixed, delta, other].map(definition =>
        actions.ref(host.get(initial).action.actions.get(definition)));
    const halfSpeed = actions.setTimeRateRange({ min: 0, max: 0.5 });
    let state = update(actions.resetCooldown(initial, world), host, halfSpeed);
    state = actions.setCooldown(state, scaled, world.get(state).cooldown);
    assert.equal(scaled.get(state).cooldown.readyAtTick, 20);

    state = update({ ...state, tick: 2 }, host, actions.setTimeRateRange({ min: 0, max: 0 }));
    state = actions.setCooldown(state, scaled, world.get(state).cooldown);
    assert.equal(scaled.get(state).cooldown.readyAtTick, Infinity);
    state = update({ ...state, tick: 6 }, host, halfSpeed);
    state = actions.setCooldown(state, world, scaled.get(state).cooldown);
    assert.equal(world.get(state).cooldown.readyAtTick, 14);
    state = actions.setCooldown(state, receiver, world.get(state).cooldown);
    assert.equal(receiver.get(state).cooldown.readyAtTick, 14);
    state = actions.resetCooldown(state, receiver);
    assert.equal(receiver.get(state).cooldown.readyAtTick, 36);
});

test("interrupted attack, successful release, and damage output are separate business stages", () => {
    const program = attack({
        id: "attack",
        normalAttack: true,
        hitType: null,
        period: { type: "FIXED", ticks: 10 },
        timing: { type: "FIXED", durationTicks: 0, triggers: [{ type: "RELEASE", offsetTicks: 0 }] },
        applyWay: "MELEE",
        select(state) {
            return {
                state,
                value: units.all(state)
                    .filter(target => target.definition.id === "target")
                    .take(1)
                    .map(units.ref)
                    .toArray(),
            };
        },
        output(state, source, self) {
            return damage(state, { attackHit: roundHit(self.state.round), source, target: self.state.round.targets[0], applyWay: "MELEE", parameters: parameters(7, "TRUE") }).state;
        },
    });
    const resource = {
        id: "attack-sp",
        initialize: (state) => ({ state, value: {} }),
        activation: null,
        sp: { initial: 0, capacity: 5, recovery: { type: "ACTION", amount: 1 }, recoverySpeed: attribute(0), recoveryMultiplier: attribute(1) },
    };
    const definition = {
        id: "actor",
        hooks: Hooks.empty(),
        presence: {},
        action: {
            ...actionCapability(program),
            select: state => ({ state, value: [] }),
        },
        skill: { definition: resource },
    };
    const target = {
        id: "target",
        hooks: Hooks.empty(),
        targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] },
        vitality: vitality(100),
    };
    let state = battle([
        { definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] },
        { definition: target, hooks: Hooks.empty(), initial: {}, position: [2, 1] },
    ]);
    const source = units.ref(get(state, 0));
    const reference = actions.ref(source.get(state).action.actions.get(program));
    state = update(state, source, units.setHook(actions.releaseAttempt, {
        id: "interrupt", priority: 0,
        invoke: (state, { execution }) => ({
            state: actions.cancel(state, execution, "INTERRUPTED"), value: undefined,
        }),
    }));
    let started = actions.start(state, reference);
    state = step(started.state, []);
    assert.equal(started.value.get(state), undefined);
    assert.equal(reference.get(state).cooldown.readyAtTick, 10);
    assert.equal(state.events.some(event => event.type === "ACTION_RELEASED"), false);
    assert.equal(get(state, 0).skill.sp.value, 0);
    assert.equal(get(state, 1).vitality.health.hp, 100);

    while (state.tick < 10) state = step(state, []);
    state = update(state, source, units.compose(units.removeHook(actions.releaseAttempt, "interrupt"), units.setHook(actions.released, {
            id: "hide-after-release", priority: 0,
            invoke: (state, { execution }) => ({
                state: update(state, execution.host, presence.disappear()),
                value: undefined,
            }),
        })));
    started = actions.start(state, reference);
    state = step(started.state, []);
    assert.equal(get(state, 0).skill.sp.value, 1);
    assert.equal(get(state, 1).vitality.health.hp, 100);
    assert.equal(started.value.get(state), undefined);

    while (state.tick < 20) state = step(state, []);
    state = update(state, source, presence.appear([1, 1]));
    state = update(state, source, units.removeHook(actions.released, "hide-after-release"));
    started = actions.start(state, reference);

    const reentrant = update(started.state, source, units.setHook(actions.released, {
        id: "restart-on-release", priority: 0,
        invoke(state, { execution }) {
            const releases = state.events.filter(event => event.type === "ACTION_RELEASED");
            assert.equal(releases.length, 1);
            assert.equal(releases[0].execution, execution);
            assert.equal(releases[0].triggerIndex, 0);
            state = actions.cancel(state, execution);
            const restarted = actions.start(actions.clearCooldown(state, reference), reference);
            assert.ok(restarted.value);
            return { state: restarted.state, value: undefined };
        },
    }));
    const interrupted = actions.advance(reentrant, started.value);
    const replacement = actions.ref(reference.get(interrupted).execution);
    assert.notEqual(replacement, started.value);
    assert.equal(replacement.get(interrupted).lifecycle, "ACTIVE");
    const events = interrupted.events.filter(event => event.type.startsWith("ACTION_"));
    assert.deepEqual(events.map(event => event.type), ["ACTION_RELEASED", "ACTION_CANCELLED"]);
    assert.equal(events[0].execution, started.value);
    assert.equal(events[1].execution, started.value);
    assert.equal(actions.dispatchReleased(interrupted, started.value), interrupted);
    assert.equal(get(interrupted, 1).vitality.health.hp, 100);

    state = step(started.state, []);
    assert.equal(get(state, 0).skill.sp.value, 2);
    assert.equal(get(state, 1).vitality.health.hp, 93);
    assert.ok(isContentEvent(state.events[0], attackStarted));
    assert.equal(state.events[0].payload.execution, started.value);
    assert.equal(state.events[0].payload.target, units.ref(get(state, 1)));
    assert.equal(state.events[1].execution, started.value);
    assert.equal(state.events.at(-1).execution, started.value);
    assert.deepEqual(state.events.map(event => event.type), ["CONTENT", "ACTION_RELEASED", "DAMAGE", "ACTION_FINISHED"]);
});

test("Combat advances an instantaneous action once per Tick and skips selection while absent", () => {
    let selections = 0;
    const program = {
        id: "instant",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: { completed: 0 } }),
        prepare: (state) => ({ state, value: {} }),
        onTick(state, source, self, action) {
            state = actions.setState(state, action, {
                completed: action.get(state).state.completed + 1,
            });
            return actions.finish(state, actions.ref(self));
        },
    };
    const resource = {
        id: "action-sp",
        initialize: (state) => ({ state, value: {} }),
        activation: null,
        sp: { initial: 0, capacity: 5, recovery: { type: "ACTION", amount: 1 }, recoverySpeed: attribute(0), recoveryMultiplier: attribute(1) },
    };
    const definition = {
        id: "actor",
        hooks: Hooks.empty(),
        presence: {},
        action: {
            ...actionCapability(program),
            select(state) {
                selections++;
                return { state, value: [program.id, program.id] };
            },
        },
        skill: { definition: resource },
    };
    const firstRun = step(battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }], { rngState: 42 }), []);
    const reference = actions.ref(get(firstRun, 0).action.actions.get(program));
    assert.equal(reference.get(firstRun).state.completed, 1);
    assert.equal(get(firstRun, 0).skill.sp.value, 0);

    const hidden = update(firstRun, units.ref(get(firstRun, 0)), presence.disappear());
    const after = step(hidden, []);
    assert.equal(selections, 1);
    assert.equal(reference.get(after).state.completed, 1);
});
