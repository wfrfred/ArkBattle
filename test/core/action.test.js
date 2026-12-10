// Contract: [action](../../docs/architecture/action.md).
import { available, defer } from "../../dist/core/lifetime/index.js";
import { Hooks } from "../../dist/core/hook.js";
import test from "node:test";
import assert from "node:assert/strict";
import { battle, get } from "../helpers/battle.js";
import * as units from "../../dist/core/unit/index.js";
import * as actions from "../../dist/core/unit/capability/action/index.js";
import * as skills from "../../dist/core/unit/capability/skill/index.js";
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
    let calls = 0;
    let created;
    const program = {
        id: "startup", normalAttack: false, applyWay: "NONE",
        period: { type: "FIXED", ticks: 5 },
        initialize: state => ({ state, value: { allowed: false } }),
        prepare: (state, _host, self) => ({ state, value: self.state.allowed ? {} : null }),
        onStart(state, host, self, action) {
            calls++;
            created = actions.ref(self);
            assert.equal(created.get(state), self);
            assert.equal(action.get(state).execution, self);
            assert.equal(action.get(state).cooldown.readyAtTick, state.tick + 5);
            assert.equal(available(state, created), true);
            assert.equal(host.get(state).action.nextExecutionId, 1);
            assert.equal(actions.start(state, action).value, null);
            return actions.cancel(state, created, "INTERRUPTED");
        },
        onTick() {
            assert.fail("a synchronously cancelled execution must not advance");
        },
        onEnd(state, _host, self, _action, end) {
            assert.equal(self.lifecycle, "ENDING");
            assert.deepEqual(end, { type: "CANCELLED", reason: "INTERRUPTED" });
            return state;
        },
    };
    const definition = { id: "actor", hooks: Hooks.empty(), action: actionCapability(program) };
    let state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const action = actions.ref(get(state, 0).action.actions.get(program));
    assert.equal(actions.start(state, action).value, null);
    assert.equal(calls, 0);
    state = actions.setState(state, action, { allowed: true });
    const started = actions.start(state, action);
    assert.equal(calls, 1);
    assert.equal(started.value, created, "the result records the creation, not continued activity");
    assert.equal(created.get(started.state), undefined);
    assert.equal(available(started.state, created), false);
    assert.equal(action.get(started.state).execution, null);
    assert.equal(actions.advance(started.state, created), started.state);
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

test("time rate only resizes opt-in cooldowns while preserving completed progress", () => {
    const timed = {
        id: "timed", normalAttack: false, applyWay: "NONE", period: { type: "TIME_RATE", mode: "PERIOD", ticks: 20 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: (state, source, self) => actions.finish(state, actions.ref(self)),
    };
    const fixed = { ...timed, id: "fixed", period: { type: "FIXED", ticks: 20 } };
    const attackSpeed = { ...timed, id: "attack", period: { type: "ATTACK_SPEED" } };
    let state = battle([{ definition: {
        id: "actor", hooks: Hooks.empty(), action: actionCapability(timed, fixed, attackSpeed),
    }, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const source = units.ref(get(state, 0));
    const references = [timed, fixed, attackSpeed].map(definition => actions.ref(source.get(state).action.actions.get(definition)));
    for (const reference of references) {
        const started = actions.start(state, reference);
        state = actions.advance(started.state, started.value);
    }
    const ready = () => references.map(reference => reference.get(state).cooldown.readyAtTick);
    assert.equal(actions.resolveTimeRate(source.get(state)), 1);
    assert.deepEqual(ready(), [20, 20, 10]);

    state = update({ ...state, tick: 4 }, source, actions.setTimeRateContribution({
        id: "slow", group: null, value: [modifier({ addition: -0.5 })],
    }));
    assert.deepEqual(ready(), [36, 20, 10]);
    state = update({ ...state, tick: 8 }, source, units.compose(
        actions.removeTimeRateContribution("slow"),
        actions.setSpeedContribution({ id: "speed", group: null, value: [modifier({ addition: 100 })] }),
    ));
    assert.deepEqual(ready(), [22, 20, 9]);

    state = update(state, source, actions.setTimeRateRange({ min: 0, max: 0 }));
    assert.equal(actions.resolveTimeRate(source.get(state)), 0);
    assert.equal(references[0].get(state).cooldown.periodTicks, 20 / 0.03);
    state = update(state, source, actions.clearTimeRateRange());
    assert.deepEqual(ready(), [22, 20, 9]);
});

test("delta time-rate cooldowns count independently until casting and reset after ending", () => {
    const timed = {
        id: "timed", normalAttack: false, applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: 3, initialTicks: 2.5 },
        initialize: state => ({ state, value: { enabled: true } }),
        canAdvanceCooldown: (_state, _host, self) => self.state.enabled,
        prepare: state => ({ state, value: {} }),
        onTick(state, _host, self) {
            return state.tick === self.startedAtTick + 2
                ? actions.finish(state, actions.ref(self))
                : state;
        },
        onEnd(state, _host, _self, action) {
            assert.equal(action.get(state).cooldown.remainingTicks, 3);
            return state;
        },
    };
    const unrelated = {
        id: "unrelated", normalAttack: false, applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: state => state,
    };
    const definition = {
        id: "actor", hooks: Hooks.empty(),
        action: {
            ...actionCapability(timed, unrelated),
            select: state => ({ state, value: state.tick >= 5 ? [timed.id] : [] }),
        },
    };
    let state = battle([{ definition, hooks: Hooks.empty(), initial: {}, position: [1, 1] }]);
    const host = units.ref(get(state, 0));
    const reference = actions.ref(host.get(state).action.actions.get(timed));
    const ongoing = actions.start(state, actions.ref(host.get(state).action.actions.get(unrelated)));
    state = ongoing.state;
    const remaining = () => reference.get(state).cooldown.remainingTicks;
    const execution = () => reference.get(state).execution;

    assert.equal(remaining(), 2.5);
    state = update(state, host, actions.setTimeRateContribution({
        id: "slow", group: null, value: [modifier({ addition: -0.5 })],
    }));
    state = step(state, []);
    assert.equal(remaining(), 2);
    state = update(state, host, actions.setTimeRateRange({ min: 0, max: 0 }));
    state = step(state, []);
    assert.equal(remaining(), 2);

    state = update(state, host, units.compose(
        actions.clearTimeRateRange(), actions.removeTimeRateContribution("slow"),
    ));
    state = actions.setState(state, reference, { enabled: false });
    state = step(state, []);
    assert.equal(remaining(), 2);
    state = actions.setState(state, reference, { enabled: true });
    state = step(state, []);
    assert.equal(remaining(), 1);
    state = step(state, []);
    assert.equal(remaining(), 0);
    assert.equal(execution(), null, "ready but not selected");
    assert.ok(ongoing.value.get(state));

    state = step(state, []);
    assert.ok(execution());
    assert.equal(remaining(), 0, "starting does not reset a delta cooldown");
    state = actions.setCooldown(state, reference, { ...reference.get(state).cooldown, remainingTicks: 2 });
    state = step(state, []);
    assert.equal(remaining(), 2, "own execution pauses even an explicitly changed cooldown");
    state = step(state, []);
    assert.equal(execution(), null);
    assert.equal(remaining(), 3, "finish resets without consuming the finishing phase");

    state = step(state, []);
    assert.equal(remaining(), 2);
    state = step(state, []);
    assert.equal(remaining(), 1);
    state = step(state, []);
    assert.ok(execution(), "cooldown resumes and permits the next round");
    state = actions.cancel(state, actions.ref(execution()), "INTERRUPTED");
    assert.equal(execution(), null);
    assert.equal(remaining(), 3, "cancellation also resets the full cooldown");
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
    state = update(state, source, units.setHook(actions.beforeRelease, {
            id: "interrupt", priority: 0,
            invoke: (state) => ({ state, value: { type: "INTERRUPT", recoveryTicks: 2 } }),
        }));
    let started = actions.start(state, reference);
    state = step(started.state, []);
    assert.equal(get(state, 0).skill.sp.value, 0);
    assert.equal(get(state, 1).vitality.health.hp, 100);

    while (state.tick < 10) state = step(state, []);
    state = update(state, source, units.compose(units.removeHook(actions.beforeRelease, "interrupt"), units.setHook(actions.released, {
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
    state = step(started.state, []);
    assert.equal(get(state, 0).skill.sp.value, 2);
    assert.equal(get(state, 1).vitality.health.hp, 93);
    assert.ok(isContentEvent(state.events[0], attackStarted));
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
