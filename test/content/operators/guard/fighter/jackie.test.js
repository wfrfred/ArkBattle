// Contract: [Content](../../../../../docs/architecture/content.md), [Resource](../../../../../docs/architecture/resource.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { resolve } from "../../../../../dist/content/operators/guard/fighter/jackie/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/fighter/jackie/unit.js";
import { advanceActions, step } from "../../../../../dist/core/battle/step.js";
import { isContentEvent } from "../../../../../dist/core/battle/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { cancel, resolveAttackPeriod, resolveSpeed, start } from "../../../../../dist/core/unit/capability/action/index.js";
import { add, remove, setHook, update } from "../../../../../dist/core/unit/index.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { applyDamage, beforeReceive, calculateDamage } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { chance } from "../../../../../dist/core/common/rng.js";
import { fixtureBattle, spawn } from "../../../../helpers/unit.js";
import { unit } from "../../../../helpers/action-fixture.js";

const tables = await loadTables();
const profile = {elite: 2, level: 70, potential: 5, trust: 100, module: {id: "uniequip_002_jaksel", level: 3}, skillIndex: 0, skillLevel: 10};
function setup(skillIndex, seed = 0) {
    let state = fixtureBattle();
    state = {...state, execution: {...state.execution, rngState: seed}};
    const actor = spawn(state, create(resolve({...profile, skillIndex}, tables)), [0,0], {
        occupancy: {tile: [0,0], direction: "RIGHT"}, facing: {direction: "RIGHT"},
    });
    const enemy = unit(1, {hp: 10000});
    return {state: add(actor.state, enemy), host: actor.ref, enemy: enemy.ref};
}

test("Jackie resolves separate module and talent evasion and legal skill boundaries", () => {
    const build = overrides => resolve({...profile, ...overrides}, tables);
    assert.equal(build({}).moduleEvadeChance, 0.15);
    assert.equal(build({}).talent.evadeChance, 0.4);
    assert.equal(build({potential: 1, module: {...profile.module, level: 2}}).talent.evadeChance, 0.35);
    assert.equal(build({module: null, elite: 0, level: 1, skillLevel: 1}).talent, null);
    assert.throws(() => build({module: null, elite: 1, level: 60, skillLevel: 8}));
    assert.throws(() => build({level: 39}));
});

test("Jackie's charged jab activates on her next attack and does not recharge itself", () => {
    const {state: initial, host} = setup(0);
    let state = skills.modify(initial, host, 3, false).state;
    // The skill phase (including commands) does not independently start an attack replacement.
    state = skills.advance(state, host);
    assert.equal(host.get(state).skill.activation, null);
    assert.equal(host.get(state).skill.sp.value, 3);
    const slot = host.get(state).action.actions.get("normal-attack").ref;
    state = step(state, [{type: "SKILL", operation: "ACTIVATE", ref: host}]);
    assert.equal(slot.get(state).execution.state.round.data.activation, host.get(state).skill.activation.ref);
    for (let tick = 1; tick <= 30; tick++) state = advanceActions({...state, tick});
    const damage = state.events.filter(e => e.type === "DAMAGE");
    assert.deepEqual(damage.map(hit => [hit.damageType, hit.amount]), [["PHYSICAL", (529 + 60 + 21 + 30) * 2.5]]);
    assert.equal(host.get(state).skill.sp.value, 0);
    assert.equal(host.get(state).skill.activation, null);
    assert.ok(state.events.some(e => e.type === "SKILL_ACTIVATED"));
});

test("Jackie's jab ends on an interrupted attack, then the same attack slot recovers SP normally", () => {
    const {state: initial, host} = setup(0);
    let state = skills.modify(initial, host, 3, false).state;
    state = advanceActions(state);
    const slot = host.get(state).action.actions.get("normal-attack").ref;
    const jab = slot.get(state).execution;
    assert.ok(jab.state.round.data.activation);
    state = cancel(state, jab.ref, "INTERRUPTED");
    assert.equal(host.get(state).skill.activation, null);
    assert.equal(host.get(state).skill.sp.value, 0);
    assert.equal(slot.get(state).execution, null);
    assert.equal(state.events.some(e => e.type === "DAMAGE"), false);
    for (let tick = 1; tick <= 40; tick++) state = advanceActions({...state, tick});
    assert.equal(host.get(state).action.actions.size, 1);
    assert.equal(host.get(state).action.actions.get("normal-attack").ref, slot);
    assert.equal(host.get(state).skill.sp.value, 1);
    assert.deepEqual(state.events.filter(e => e.type === "DAMAGE").map(e => e.amount), [529 + 60 + 21 + 30]);
});

test("Jackie's jab spends SP only with a target and closes an abandoned round", () => {
    const {state: initial, host, enemy} = setup(0);
    let state = skills.modify(initial, host, 3, false).state;
    state = update(state, host, setHook(skills.activationStarted, {
        id: "remove-target",
        priority: 0,
        invoke: (battle) => ({
            state: remove(battle, enemy, {reason: "DEATH", killer: null}),
            value: undefined,
        }),
    }));
    const slot = host.get(state).action.actions.get("normal-attack").ref;
    state = advanceActions(state);
    assert.equal(host.get(state).skill.activation, null);
    assert.equal(host.get(state).skill.sp.value, 0);
    assert.equal(slot.get(state).execution, null);
    assert.equal(state.events.filter(e => e.type === "SKILL_ACTIVATED").length, 1);
    assert.equal(state.events.filter(e => e.type === "SKILL_ENDED").length, 1);
    assert.equal(state.events.some(e => isContentEvent(e, attackStarted)), false);
    state = skills.modify(state, host, 3, false).state;
    state = advanceActions({...state, tick: 1});
    assert.equal(host.get(state).skill.sp.value, 3);
    assert.equal(slot.get(state).execution, null);
    assert.equal(state.events.filter(e => e.type === "SKILL_ACTIVATED").length, 1);
});

test("Jackie dodges a physical blow after talent and module miss, gains speed, and counterattacks once per interval", () => {
    const {state: initial, host, enemy} = setup(1, 21); // .432, .447 and .283 against 40%, 15% and 70%.
    let state = skills.modify(initial, host, 30, false).state;
    state = skills.activate(state, skills.ref(host.get(state).skill), null).state;
    const atk = 529 + 60 + 21 + 30;
    const hit = (at, type) => damage({...state, tick: at}, {source: enemy, target: host, applyWay: "MELEE", parameters: parameters(600, type)});
    let incoming = hit(0, "ARTS");
    assert.equal(incoming.value.type, "APPLIED");
    state = incoming.state;
    assert.equal(resolveSpeed(host.get(state)), 100);
    incoming = hit(0, "PHYSICAL");
    assert.equal(incoming.value.received.reason, "MISS");
    state = incoming.state;
    assert.equal(resolveSpeed(host.get(state)), 112);
    const period = resolveAttackPeriod(host.get(state));
    assert.ok(Math.abs(period - 0.78 * 30 * 0.5 / 1.12) < 1e-6);
    state = hit(1, "PHYSICAL").state;
    for (let tick = 1; tick <= 25; tick++) state = advanceActions({...state, tick});
    assert.deepEqual(state.events.filter(e => e.type === "DAMAGE" && e.targetUnitId === enemy.id).map(e => e.amount), [atk * 1.6]);
    state = effects.advance({...state, tick: 151});
    assert.equal(resolveSpeed(host.get(state)), 100);
    state = skills.advance({...state, tick: 540}, host);
    assert.ok(Math.abs(resolveAttackPeriod(host.get(state)) - 0.78 * 30) < 1e-6);
    for (let tick = 540; tick < 570; tick++) state = advanceActions({...state, tick});
    assert.equal(state.events.filter(e => e.type === "DAMAGE" && e.targetUnitId === enemy.id).at(-1).amount, atk);
});

test("FGT-X rolls independently after talent even when an earlier receiver zeroes damage", () => {
    const {state: initial, host, enemy} = setup(0, 1);
    const first = chance(initial.execution.rngState, 0.4);
    const second = chance(first.state, 0.15);
    assert.equal(first.value, false);
    assert.equal(second.value, true);
    const state = update(initial, host, setHook(beforeReceive, {
        id: "zero", priority: 0,
        invoke: (battle, _context, pending) => ({state: battle, value: {...pending, amount: 0}}),
    }));
    const incoming = {
        source: enemy, killer: enemy, target: host, applyWay: "MELEE", attackType: "NORMAL",
        nature: "DAMAGE", hitRecovery: true, parameters: parameters(600, "PHYSICAL"),
    };
    const calculated = calculateDamage(state, incoming, null);
    const dodged = applyDamage(incoming, calculated, null);
    assert.equal(dodged.value.received.reason, "MISS");
    assert.equal(dodged.state.execution.rngState, second.state);
    assert.equal(resolveSpeed(host.get(dodged.state)), 112);

    const forbidden = applyDamage(incoming, calculated, {exclude: [], forbidden: new Set(["MISS"])});
    assert.equal(forbidden.value.type, "APPLIED");
    assert.equal(forbidden.state.execution.rngState, second.state);
    assert.equal(resolveSpeed(host.get(forbidden.state)), 100);
});

test("S2 adds its own dodge draw on zero work values and removes it with the activation", () => {
    const {state: initial, host, enemy} = setup(1, 21);
    const first = chance(initial.execution.rngState, 0.4);
    const second = chance(first.state, 0.15);
    const third = chance(second.state, 0.7);
    assert.deepEqual([first.value, second.value, third.value], [false, false, true]);
    let state = update(initial, host, setHook(beforeReceive, {
        id: "zero", priority: 0,
        invoke: (battle, _context, pending) => ({state: battle, value: {...pending, amount: 0}}),
    }));
    state = skills.modify(state, host, 30, false).state;
    const activation = skills.activate(state, skills.ref(host.get(state).skill), null);
    assert.ok(activation.value);
    const hit = battle => damage(battle, {
        source: enemy, target: host, applyWay: "MELEE", parameters: parameters(600, "PHYSICAL"),
    });
    const count = battle => effects.forHost(battle, host)
        .filter(effect => effect.definition.id === "protection/dodge").toArray().length;
    assert.equal(count(activation.state), 3);
    const dodged = hit(activation.state);
    assert.equal(dodged.value.received.reason, "MISS");
    assert.equal(dodged.state.execution.rngState, third.state);
    assert.equal(resolveSpeed(host.get(dodged.state)), 112);
    assert.ok(host.get(dodged.state).action.actions.get("strike-back").execution);

    const ended = skills.cancel(activation.state, activation.value);
    assert.equal(count(ended), 2);
    const received = hit(ended);
    assert.equal(received.value.type, "APPLIED");
    assert.equal(received.state.execution.rngState, second.state);
    assert.equal(resolveSpeed(host.get(received.state)), 100);
    assert.equal(host.get(received.state).action.actions.get("strike-back").execution, null);
});

test("Jackie S2 restores an immediately available ordinary attack when cancelled early", () => {
    const {state: initial, host} = setup(1, 21);
    const slot = host.get(initial).action.actions.get("normal-attack").ref;
    const ordinary = start(initial, slot);
    assert.ok(ordinary.value);
    assert.ok(slot.get(ordinary.state).cooldown.readyAtTick > ordinary.state.tick);
    const charged = skills.modify(ordinary.state, host, 30, false).state;
    const activation = skills.activate(charged, skills.ref(host.get(charged).skill), null);
    assert.ok(activation.value);
    assert.equal(slot.get(activation.state).execution, null);
    assert.ok(slot.get(activation.state).cooldown.readyAtTick > activation.state.tick);
    const ended = skills.cancel(activation.state, activation.value);
    assert.equal(slot.get(ended).cooldown.readyAtTick, ended.tick);
    assert.ok(start(ended, slot).value);
});
