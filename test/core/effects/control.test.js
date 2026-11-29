// Contract: [effect](../../../docs/architecture/effect.md#10-标准效果库与候选范围).
import { attribute as defineAttribute, vitality as defineVitality } from "../../helpers/attribute.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../../helpers/battle.js";
import { blocker } from "../../../dist/core/unit/capability/blocking/index.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as units from "../../../dist/core/unit/index.js";
import * as blocking from "../../../dist/core/battle/blocking/index.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../dist/core/unit/capability/skill/index.js";
import * as sp from "../../../dist/core/unit/capability/skill/sp.js";
import * as effects from "../../../dist/core/effect/index.js";
import { advance as advanceLocomotion, setTarget, setSpeedContribution, removeSpeedContribution } from "../../../dist/core/unit/capability/locomotion/index.js";
import * as facing from "../../../dist/core/unit/capability/facing/index.js";
import { resolveResistance } from "../../../dist/core/unit/capability/vitality/index.js";
import { resolve as resolveAttribute } from "../../../dist/core/unit/attribute.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import { stun, stunRestriction, silence, blockSpRecovery, bind, sluggish, cold, frozen, applyCold } from "../../../dist/core/effects/control.js";
import { effectInitial } from "../../helpers/effect.js";

function actor(ignoreRestrictions, onEnd = state => state) {
    const action = {
        id: "held", applyWay: "NONE", period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: state => state,
        onEnd,
    };
    const skill = {
        id: "control-skill", initialize: state => ({ state, value: {} }),
        sp: { initial: 10, capacity: 10, recovery: { type: "TIME" }, recoverySpeed: defineAttribute(1), recoveryMultiplier: defineAttribute(1) },
        activation: { trigger: "MANUAL", ignoreRestrictions, requirement: 10, cost: 10, initialize: () => ({ state: {}, duration: { type: "INFINITE" } }) },
    };
    const definition = {
        id: "controlled", hooks: Hooks.empty(),
        action: { speed: defineAttribute(100, 20), interval: defineAttribute(10), definitions: [action] },
        skill: { definition: skill },
        blocker: { calculateOffset: blocking.calculateOffset, capacity: 1, rule: { ...blocker.ground, radius: 2 }, restrictions: [] },
        facing: { restrictions: [] },
        locomotion: { halfBodyWidth: 0, speed: defineAttribute(1), steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 } },
    };
    return { definition, action, skill };
}

function canMove(state, reference) {
    const self = reference.get(state);
    const goal = [self.position[0] + 0.05, self.position[1]];
    const moved = advanceLocomotion(units.update(state, reference, setTarget({ nextPoint: goal, goal })), reference);
    return reference.get(moved).position[0] > self.position[0];
}

function timed(ticks) {
    return { ...effectInitial, expiration: { type: "DURATION", duration: ticks, remaining: ticks, rate: 1 } };
}

function advance(state, tick) {
    while (state.tick < tick) state = effects.advance({ ...state, tick: state.tick + 1 });
    return state;
}

function active(state, host, definition) {
    return effects.forHost(state, host).filter(effect => effect.definition === definition && effect.lifecycle === "ACTIVE").toArray();
}

function controlBattle(content, side = "ENEMY") {
    const definition = {
        ...content.definition,
        classification: { type: "DEVICE", side, filterTags: [], groupTags: [] },
        vitality: defineVitality(100, { resistance: defineAttribute(50, 0, 100) }),
    };
    return battle([
        { hooks: Hooks.empty(), definition, position: [1, 1], initial: { locomotion: { mode: "WALK" }, facing: { direction: "RIGHT" } } },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "blockable", hooks: Hooks.empty(), layer: { type: "GROUND" }, blockable: { volume: 1, restrictions: [] } }, position: [1.5, 1] },
    ]);
}

function moveSpeed(state, reference) {
    const self = reference.get(state);
    return resolveAttribute(self.definition.locomotion.speed, self.locomotion.speed, state, self);
}

test("stun interrupts the current action, suppresses its affected capabilities, and withdraws only its own restrictions", () => {
    const endings = [];
    const content = actor([], (state, _source, _self, _action, end) => { endings.push(end); return state; });
    let state = battle([
        { hooks: Hooks.empty(), definition: content.definition, position: [1, 1], initial: { locomotion: { mode: "WALK" }, facing: { direction: "RIGHT" } } },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "blockable", hooks: Hooks.empty(), layer: { type: "GROUND" }, blockable: { volume: 1, restrictions: [] } }, position: [1.5, 1] },
    ]);
    const source = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    const action = actions.ref(source.get(state).action.actions.get(content.action));
    const skill = skills.ref(source.get(state).skill);
    state = blocking.search(state, source);
    assert.equal(blocking.blockerOf(state, target).id, source.id);
    const started = actions.start(state, action);
    state = sp.pay(started.state, source, 5).state;
    const first = effects.install(state, source, stun, effectInitial);
    const second = effects.install(first.state, source, stun, effectInitial);
    state = second.state;

    assert.deepEqual(endings, [{ type: "CANCELLED", reason: "INTERRUPTED" }]);
    assert.equal(started.value.get(state), undefined);
    assert.equal(actions.start(state, action).value, null);
    assert.equal(canMove(state, source), false);
    assert.equal(facing.turn(state, source, "LEFT"), state);
    assert.equal(blocking.blockerOf(state, target), undefined);
    state = sp.recover(state, source, "TIME", 5).state;
    assert.equal(get(state, 0).skill.sp.value, 10);
    assert.equal(skills.activate(state, skill, null).value, null);

    state = effects.setEnabled(state, first.value, false);
    assert.equal(actions.start(state, action).value, null);
    assert.equal(facing.turn(state, source, "LEFT"), state);
    state = effects.remove(state, second.value);
    state = { ...state, tick: 1 };
    assert.notEqual(actions.start(state, action).value, null);
    assert.equal(canMove(state, source), true);
    state = facing.turn(state, source, "LEFT");
    assert.equal(get(state, 0).facing.direction, "LEFT");
    assert.notEqual(skills.activate(state, skill, null).value, null);
    assert.equal(blocking.blockerOf(state, target), undefined);
    state = blocking.search(state, source);
    assert.equal(blocking.blockerOf(state, target).id, source.id);
});

test("silence blocks activation while SP prevention independently blocks recovery", () => {
    const content = actor([]);
    let state = battle([{ hooks: Hooks.empty(), definition: content.definition, position: [1, 1], initial: { locomotion: { mode: "WALK" }, facing: { direction: "RIGHT" } } }]);
    const source = units.ref(get(state, 0));
    const skill = skills.ref(source.get(state).skill);
    const parent = effects.install(state, source, { id: "combined-control", group: null, initialize: () => ({}) }, effectInitial);
    const scopes = [parent.value];
    const silenced = effects.install(parent.state, source, silence, { ...effectInitial, scopes });
    state = silenced.state;
    assert.equal(skills.activate(state, skill, null).value, null);
    assert.notEqual(actions.start(state, actions.ref(source.get(state).action.actions.get(content.action))).value, null);
    assert.equal(canMove(state, source), true);

    state = sp.pay(state, source, 1).state;
    const blocked = effects.install(state, source, blockSpRecovery, { ...effectInitial, scopes });
    state = blocked.state;
    assert.equal(sp.recover(state, source, "EXTERNAL", 1).value.type, "REJECTED");
    state = effects.setEnabled(state, blocked.value, false);
    state = sp.recover(state, source, "EXTERNAL", 1).state;
    assert.equal(get(state, 0).skill.sp.value, 10);
    assert.equal(skills.activate(state, skill, null).value, null);
    state = effects.remove(state, parent.value);
    assert.equal(silenced.value.get(state), undefined);
    assert.equal(blocked.value.get(state), undefined);
    assert.notEqual(skills.activate(state, skill, null).value, null);
});

test("a skill can ignore every stun source for activation while silence, SP and other stun constraints remain", () => {
    const content = actor([stunRestriction]);
    let state = battle([
        { hooks: Hooks.empty(), definition: content.definition, position: [1, 1], initial: { locomotion: { mode: "WALK" }, facing: { direction: "RIGHT" } } },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "blockable", hooks: Hooks.empty(), layer: { type: "GROUND" }, blockable: { volume: 1, restrictions: [] } }, position: [1.5, 1] },
    ]);
    const source = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    const reference = skills.ref(source.get(state).skill);
    const first = effects.install(state, source, stun, effectInitial);
    const second = effects.install(first.state, source, stun, effectInitial);
    const silenced = effects.install(second.state, source, silence, effectInitial);
    state = silenced.state;
    const rejected = skills.activate(state, reference, null);
    assert.equal(rejected.value, null);
    assert.equal(rejected.state, state);
    state = effects.remove(state, silenced.value);
    state = sp.pay(state, source, 5).state;
    const insufficient = skills.activate(state, reference, null);
    assert.equal(insufficient.value, null);
    assert.equal(insufficient.state, state);
    state = sp.recover(state, source, "TIME", 5).state;
    const activated = skills.activate(state, reference, null);
    state = activated.state;
    assert.notEqual(activated.value, null);
    assert.equal(get(state, 0).skill.sp.value, 0);
    assert.equal(first.value.get(state).lifecycle, "ACTIVE");
    assert.equal(second.value.get(state).lifecycle, "ACTIVE");
    assert.equal(actions.start(state, actions.ref(source.get(state).action.actions.get(content.action))).value, null);
    assert.equal(canMove(state, source), false);
    assert.equal(facing.turn(state, source, "LEFT"), state);
    state = blocking.search(state, source);
    assert.equal(blocking.blockerOf(state, target), undefined);
});

test("overlapping bind instances restrict only locomotion and withdraw independently", () => {
    const endings = [];
    const content = actor([], (state, _source, _self, _action, end) => { endings.push(end); return state; });
    let state = controlBattle(content);
    const host = units.ref(get(state, 0));
    const other = units.ref(get(state, 1));
    const action = actions.ref(host.get(state).action.actions.get(content.action));
    state = blocking.search(state, host);
    const started = actions.start(state, action);
    const first = effects.install(started.state, host, bind, timed(2));
    const second = effects.install(first.state, host, bind, timed(4));
    state = second.state;

    assert.equal(canMove(state, host), false);
    assert.equal(moveSpeed(state, host), 1);
    assert.deepEqual(endings, []);
    assert.notEqual(started.value.get(state), undefined);
    assert.equal(blocking.blockerOf(state, other).id, host.id);
    assert.equal(host.get(facing.turn(state, host, "LEFT")).facing.direction, "LEFT");
    assert.notEqual(skills.activate(state, skills.ref(host.get(state).skill), null).value, null);

    state = effects.setEnabled(state, first.value, false);
    assert.equal(canMove(state, host), false);
    state = effects.setEnabled(state, first.value, true);
    state = advance(state, 2);
    assert.equal(first.value.get(state), undefined);
    assert.equal(canMove(state, host), false);
    state = effects.remove(state, second.value, "CANCELLED");
    assert.equal(canMove(state, host), true);
});

test("overlapping sluggish instances impose one speed multiplier without restricting movement", () => {
    let state = controlBattle(actor([]));
    const host = units.ref(get(state, 0));
    state = units.update(state, host, setSpeedContribution({ id: "speed-scaler", group: null, value: [modifier({ finalScaler: 0.5 })] }));
    const first = effects.install(state, host, sluggish, timed(2));
    const second = effects.install(first.state, host, sluggish, { ...effectInitial, expiration: { type: "DEADLINE", tick: 4 } });
    state = second.state;

    assert.notEqual(first.value, second.value);
    assert.equal(moveSpeed(state, host), 0.1);
    assert.equal(canMove(state, host), true);
    assert.equal(actions.resolveSpeed(host.get(state)), 100);
    state = advance(state, 2);
    assert.equal(first.value.get(state), undefined);
    assert.equal(moveSpeed(state, host), 0.1);
    state = effects.setEnabled(state, second.value, false);
    assert.equal(moveSpeed(state, host), 0.5);
    state = effects.setEnabled(state, second.value, true);
    assert.equal(moveSpeed(state, host), 0.1);
    state = advance(state, 4);
    assert.equal(second.value.get(state), undefined);
    assert.equal(moveSpeed(state, host), 0.5);
    state = units.update(state, host, removeSpeedContribution("speed-scaler"));
    assert.equal(moveSpeed(state, host), 1);
});

test("PAIR consumes cold into freeze for the longer remaining time and supports independent overlapping freezes", () => {
    const endings = [];
    const content = actor([stunRestriction], (state, _source, _self, _action, end) => { endings.push(end); return state; });
    let state = controlBattle(content);
    const host = units.ref(get(state, 0));
    const other = units.ref(get(state, 1));
    const action = actions.ref(host.get(state).action.actions.get(content.action));
    const skill = skills.ref(host.get(state).skill);
    state = blocking.search(state, host);
    const started = actions.start(state, action);

    state = applyCold(started.state, host, other, 6, "PAIR");
    assert.equal(active(state, host, cold.PAIR).length, 1);
    assert.equal(actions.resolveSpeed(host.get(state)), 70);
    assert.notEqual(started.value.get(state), undefined);
    assert.equal(canMove(state, host), true);
    state = advance(state, 2);
    state = applyCold(state, host, null, 2, "PAIR");
    assert.equal(active(state, host, cold.PAIR).length, 0);
    assert.equal(active(state, host, frozen.PAIR).length, 1);
    assert.equal(resolveResistance(state, host.get(state)), 35);
    assert.deepEqual(endings, [{ type: "CANCELLED", reason: "INTERRUPTED" }]);
    assert.equal(started.value.get(state), undefined);
    assert.equal(actions.start(state, action).value, null);
    assert.equal(skills.activate(state, skill, null).value, null);
    assert.equal(canMove(state, host), false);
    assert.equal(facing.turn(state, host, "LEFT"), state);
    assert.equal(blocking.blockerOf(state, other), undefined);
    state = sp.pay(state, host, 5).state;
    state = sp.recover(state, host, "TIME", 5).state;
    assert.equal(host.get(state).skill.sp.value, 10);

    state = advance(state, 3);
    state = applyCold(state, host, null, 2, "PAIR");
    assert.equal(active(state, host, cold.PAIR).length, 1);
    assert.equal(active(state, host, frozen.PAIR).length, 1);
    state = applyCold(state, host, other, 6, "PAIR");
    assert.equal(active(state, host, cold.PAIR).length, 0);
    assert.equal(active(state, host, frozen.PAIR).length, 2);
    assert.equal(resolveResistance(state, host.get(state)), 35);
    state = advance(state, 6);
    assert.equal(active(state, host, frozen.PAIR).length, 1);
    assert.equal(canMove(state, host), false);
    assert.equal(resolveResistance(state, host.get(state)), 35);
    state = advance(state, 9);
    assert.equal(active(state, host, frozen.PAIR).length, 0);
    assert.equal(resolveResistance(state, host.get(state)), 50);
    assert.equal(actions.resolveSpeed(host.get(state)), 100);
    assert.equal(canMove(state, host), true);
    assert.notEqual(actions.start(state, action).value, null);
    assert.notEqual(skills.activate(state, skill, null).value, null);
    assert.equal(host.get(facing.turn(state, host, "LEFT")).facing.direction, "LEFT");
    assert.equal(blocking.blockerOf(blocking.search(state, host), other).id, host.id);
});

test("REFRESH uses the incoming cold duration on conversion and never shortens an existing freeze", () => {
    let state = controlBattle(actor([]), "ALLY");
    const host = units.ref(get(state, 0));

    state = applyCold(state, host, null, 10, "REFRESH");
    state = advance(state, 1);
    state = applyCold(state, host, null, 3, "REFRESH");
    assert.equal(active(state, host, cold.REFRESH).length, 0);
    const freeze = effects.ref(active(state, host, frozen.REFRESH)[0]);
    assert.equal(canMove(state, host), false);
    assert.equal(resolveResistance(state, host.get(state)), 50);
    state = applyCold(state, host, null, 1, "REFRESH");
    state = advance(state, 3);
    assert.equal(freeze.get(state).lifecycle, "ACTIVE");
    state = advance(state, 4);
    assert.equal(freeze.get(state), undefined);
    assert.equal(canMove(state, host), true);

    state = applyCold(state, host, null, 2, "REFRESH");
    state = applyCold(state, host, null, 3, "REFRESH");
    state = advance(state, 5);
    state = applyCold(state, host, null, 5, "REFRESH");
    assert.equal(active(state, host, cold.REFRESH).length, 0);
    assert.equal(active(state, host, frozen.REFRESH).length, 1);
    state = advance(state, 9);
    assert.equal(canMove(state, host), false);
    state = advance(state, 10);
    assert.equal(active(state, host, frozen.REFRESH).length, 0);
    assert.equal(canMove(state, host), true);
});

test("cold modes do not combine with each other and shared penalties do not stack", () => {
    let state = controlBattle(actor([]));
    const host = units.ref(get(state, 0));
    state = applyCold(state, host, null, 5, "PAIR");
    const pairCold = effects.ref(active(state, host, cold.PAIR)[0]);
    state = applyCold(state, host, null, 8, "REFRESH");
    assert.equal(actions.resolveSpeed(host.get(state)), 70);
    assert.equal(active(state, host, cold.REFRESH).length, 1);
    assert.equal(canMove(state, host), true);
    state = effects.setEnabled(state, pairCold, false);
    assert.equal(actions.resolveSpeed(host.get(state)), 70);
    state = effects.setEnabled(state, pairCold, true);
    state = applyCold(state, host, null, 2, "PAIR");
    const pairFreeze = effects.ref(active(state, host, frozen.PAIR)[0]);
    assert.equal(active(state, host, cold.REFRESH).length, 1);

    state = applyCold(state, host, null, 6, "REFRESH");
    const refreshFreeze = effects.ref(active(state, host, frozen.REFRESH)[0]);
    assert.equal(resolveResistance(state, host.get(state)), 35);
    state = effects.setEnabled(state, pairFreeze, false);
    assert.equal(resolveResistance(state, host.get(state)), 35);
    assert.equal(canMove(state, host), false);
    state = effects.remove(state, refreshFreeze, "CANCELLED");
    assert.equal(resolveResistance(state, host.get(state)), 50);
    assert.equal(canMove(state, host), true);
    state = effects.setEnabled(state, pairFreeze, true);
    assert.equal(resolveResistance(state, host.get(state)), 35);
    assert.equal(canMove(state, host), false);
    state = advance(state, 5);
    assert.equal(resolveResistance(state, host.get(state)), 50);
    assert.equal(canMove(state, host), true);
});

test("inactive cold cannot trigger freeze and host removal cleans up all control effects", () => {
    let state = controlBattle(actor([]));
    const host = units.ref(get(state, 0));
    const other = units.ref(get(state, 1));
    state = applyCold(state, host, other, 8, "PAIR");
    assert.equal(applyCold(state, host, other, 0, "PAIR"), state);
    const disabled = effects.ref(active(state, host, cold.PAIR)[0]);
    state = effects.setEnabled(state, disabled, false);
    assert.equal(actions.resolveSpeed(host.get(state)), 100);
    state = applyCold(state, host, other, 3, "PAIR");
    const current = effects.ref(active(state, host, cold.PAIR)[0]);
    assert.equal(active(state, host, frozen.PAIR).length, 0);
    assert.equal(actions.resolveSpeed(host.get(state)), 70);
    state = effects.remove(state, current, "CANCELLED");
    assert.equal(actions.resolveSpeed(host.get(state)), 100);
    state = effects.remove(state, disabled, "CANCELLED");
    state = applyCold(state, host, other, 1, "PAIR");
    state = advance(state, 1);
    state = applyCold(state, host, other, 3, "PAIR");
    assert.equal(active(state, host, frozen.PAIR).length, 0);
    state = applyCold(state, host, other, 3, "REFRESH");
    state = applyCold(state, host, other, 5, "REFRESH");
    state = effects.install(state, host, bind, timed(2)).state;
    state = effects.install(state, host, sluggish, timed(5)).state;

    state = units.remove(state, other, { reason: "SCRIPT" });
    assert.equal(active(state, host, cold.PAIR).length, 1);
    assert.equal(active(state, host, frozen.REFRESH).length, 1);
    state = applyCold(state, host, other, 1, "PAIR");
    assert.equal(active(state, host, frozen.PAIR).length, 1);
    state = units.remove(state, host, { reason: "SCRIPT" });
    assert.equal(host.get(state), undefined);
    assert.equal(effects.forHost(state, host).toArray().length, 0);
});

test("periodic sluggish applications overlap continuously and the final application expires after the emitter ends", () => {
    let state = controlBattle(actor([]));
    const host = units.ref(get(state, 0));
    const emitter = {
        id: "periodic-slow-fixture",
        group: null,
        initialize: () => ({}),
        onTick(battle) {
            return battle.tick % 4 === 0
                ? effects.install(battle, host, sluggish, timed(5)).state
                : battle;
        },
    };
    const installed = effects.install(state, host, emitter, effectInitial);
    state = effects.install(installed.state, host, sluggish, timed(5)).state;
    for (let tick = 1; tick <= 12; tick++) {
        state = advance(state, tick);
        assert.equal(moveSpeed(state, host), 0.2, `tick ${tick}`);
    }

    state = effects.remove(state, installed.value);
    state = advance(state, 16);
    assert.equal(moveSpeed(state, host), 0.2);
    state = advance(state, 17);
    assert.equal(moveSpeed(state, host), 1);
    assert.equal(active(state, host, sluggish).length, 0);
});
