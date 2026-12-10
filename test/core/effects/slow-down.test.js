// Contract: [Effect](../../../docs/architecture/effect.md#标准属性效果), [Action](../../../docs/architecture/action.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";
import { attribute } from "../../helpers/attribute.js";
import { actionCapability } from "../../helpers/actions.js";
import { definition as skillDefinition } from "../../helpers/skill.js";
import { effectInitial } from "../../helpers/effect.js";
import { Hooks } from "../../../dist/core/hook.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import * as effects from "../../../dist/core/effect/index.js";
import { slowDown } from "../../../dist/core/effects/slow-down.js";
import { resistance } from "../../../dist/core/effects/abnormal/index.js";
import { advance as advanceSkill } from "../../../dist/core/unit/capability/skill/index.js";
import * as action from "../../../dist/core/unit/capability/action/index.js";
import * as locomotion from "../../../dist/core/unit/capability/locomotion/index.js";
import { resolveMovement } from "../../../dist/core/unit/capability/locomotion/query.js";
import { compose, update } from "../../../dist/core/unit/index.js";

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);

test("slow down stacks and refreshes by source, while the strongest enabled source supplies all three multipliers", () => {
    const host = spawn(battle(), {
        id: "host", hooks: Hooks.empty(), action: actionCapability(),
        locomotion: {
            halfBodyWidth: 0.1, speed: attribute(1, 0.1),
            steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
        },
    }, [1, 1], { locomotion: { mode: "WALK" } });
    const first = spawn(host.state, { id: "source", hooks: Hooks.empty() }, [2, 1]);
    const second = spawn(first.state, { id: "source", hooks: Hooks.empty() }, [3, 1]);
    let state = update(second.state, host.ref, compose(
        locomotion.setTarget({ nextPoint: [4, 1], goal: [4, 1] }),
        locomotion.setSpeedContribution({ id: "ordinary", group: null, value: [modifier({ multiplier: 0.2 })] }),
    ));
    let delta;
    state = effects.install(state, host.ref, {
        id: "test/host-clock", group: null, initialize: () => ({}),
        affectedByTimeRate: true, tickClock: "HOST",
        onTick(battle, _self, _previous, deltaTicks) {
            delta = deltaTicks;
            return battle;
        },
    }, effectInitial).state;
    const expectStrength = strength => {
        const unit = host.ref.get(state);
        near(resolveMovement(state, unit).speed, 1.2 - strength);
        near(action.resolveSpeed(unit), 100 * (1 - strength));
        near(action.resolveTimeRate(unit), 1 - strength);
    };
    const definition = slowDown(0.06, 10);
    const initial = { ...effectInitial, source: first.ref, expiration: effects.duration(90) };
    const applied = effects.install(state, host.ref, definition, initial);
    state = applied.state;
    expectStrength(0.06);
    const stack = () => {
        const repeated = effects.install(state, host.ref, definition, initial);
        assert.equal(repeated.value, applied.value);
        state = repeated.state;
    };
    stack();
    expectStrength(0.12);
    const competing = effects.install(state, host.ref, slowDown(0.25, 1), {
        ...effectInitial, source: second.ref, expiration: effects.duration(120),
    });
    assert.notEqual(competing.value, applied.value);
    state = competing.state;
    expectStrength(0.25);

    for (let i = 2; i < 6; i++) stack();
    expectStrength(0.36);
    state = effects.setEnabled(state, applied.value, false);
    for (let i = 6; i < 10; i++) stack();
    expectStrength(0.25);
    state = effects.setEnabled(state, applied.value, true);
    expectStrength(0.6);

    state = effects.advance(state);
    near(delta, 0.4);
    assert.equal(applied.value.get(state).expiration.remaining, 89);
    stack();
    assert.equal(effects.stacks(applied.value.get(state)), 10);
    assert.equal(applied.value.get(state).expiration.remaining, 90);
    assert.equal(competing.value.get(state).expiration.remaining, 119);
    for (let i = 0; i < 90; i++) state = effects.advance(state);
    assert.equal(applied.value.get(state), undefined);
    expectStrength(0.25);
    state = effects.advance(state);
    near(delta, 0.75);
    state = effects.remove(state, competing.value);
    expectStrength(0);
    state = effects.advance(state);
    assert.equal(delta, 1);
});

test("slow down distinguishes attack periods, opted-in fixed periods and ordinary fixed periods", () => {
    const host = spawn(battle(), {
        id: "host", hooks: Hooks.empty(), action: actionCapability(),
    }, [1, 1]);
    const initial = { ...effectInitial, expiration: effects.duration(10) };
    const definition = slowDown(0.5, 2);
    const applied = effects.install(host.state, host.ref, definition, initial);
    let state = applied.state;
    const periods = () => {
        const self = host.ref.get(state);
        return [
            action.resolvePeriod(self, { period: { type: "ATTACK_SPEED" } }),
            action.resolvePeriod(self, { period: { type: "TIME_RATE", mode: "PERIOD", ticks: 20 } }),
            action.resolvePeriod(self, { period: { type: "FIXED", ticks: 20 } }),
        ];
    };
    assert.deepEqual(periods(), [20, 40, 20]);

    state = effects.install(state, host.ref, definition, initial).state;
    assert.equal(action.resolveTimeRate(host.ref.get(state)), 0);
    assert.equal(periods()[1], 20 / 0.03);
    state = effects.remove(state, applied.value);
    assert.deepEqual(periods(), [10, 20, 20]);
});

test("opted-in effect clocks slow, freeze and resume without Action, sharing the resistance-adjusted delta", () => {
    const skill = skillDefinition();
    const host = spawn(battle(), {
        id: "host", hooks: Hooks.empty(),
        skill: { definition: { ...skill, sp: { ...skill.sp, initial: 0 } } },
    }, [1, 1]);
    const trace = [];
    const periodic = {
        id: "test/periodic", group: null, initialize: () => ({}),
        affectedByTimeRate: true, tickClock: "HOST",
        onTick(b, self, previous, deltaTicks) {
            assert.equal(self.ref.get(b), self);
            trace.push([self.definition.id, deltaTicks, self.expiration.remaining]);
            return b;
        },
        onEnd(b, self, reason) {
            trace.push([self.definition.id, reason]);
            return b;
        },
    };
    const timed = effects.install(host.state, host.ref, periodic, {
        ...effectInitial, resistable: true, expiration: effects.duration(1.25),
    });
    const infinite = effects.install(timed.state, host.ref, { ...periodic, id: "test/infinite" }, {
        ...effectInitial, resistable: true,
    });
    const ordinary = effects.install(infinite.state, host.ref, {
        id: "test/ordinary", group: null, initialize: () => ({}), onTick: periodic.onTick,
    }, { ...effectInitial, expiration: effects.duration(10) });
    const world = effects.install(ordinary.state, host.ref, {
        ...periodic, id: "test/world-clock", tickClock: "WORLD",
    }, { ...effectInitial, expiration: effects.duration(10) });
    const resisted = effects.install(world.state, host.ref, resistance(0.5), effectInitial);
    const definition = slowDown(0.75, 2);
    const initial = { ...effectInitial, expiration: effects.duration(10) };
    const applied = effects.install(resisted.state, host.ref, definition, initial);
    let state = effects.advance(applied.state);
    assert.deepEqual(trace.splice(0), [
        ["test/periodic", 0.5, 0.75], ["test/infinite", 0.5, undefined],
        ["test/ordinary", 1, 9], ["test/world-clock", 1, 9.75],
    ]);

    state = effects.install(state, host.ref, definition, initial).state;
    state = advanceSkill(state, host.ref);
    const spRemaining = host.ref.get(state).skill.sp.recovery.remainingTicks;
    state = advanceSkill(effects.advance(state), host.ref);
    assert.equal(host.ref.get(state).skill.sp.recovery.remainingTicks, spRemaining - 1);
    assert.equal(applied.value.get(state).expiration.remaining, 9);
    assert.deepEqual(trace.splice(0), [
        ["test/periodic", 0, 0.75], ["test/infinite", 0, undefined],
        ["test/ordinary", 1, 8], ["test/world-clock", 1, 9.75],
    ]);

    state = effects.advance(effects.remove(state, applied.value));
    assert.equal(timed.value.get(state), undefined);
    assert.deepEqual(trace, [
        ["test/periodic", 2, 0], ["test/periodic", "EXPIRED"],
        ["test/infinite", 2, undefined], ["test/ordinary", 1, 7],
        ["test/world-clock", 1, 8.75],
    ]);
});
