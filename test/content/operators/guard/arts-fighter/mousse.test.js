// Contract: [Content](../../../../../docs/architecture/content.md), [Skill](../../../../../docs/architecture/skill.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { resolve } from "../../../../../dist/content/operators/guard/arts-fighter/mousse/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/arts-fighter/mousse/unit.js";
import { advanceActions } from "../../../../../dist/core/battle/step.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as rng from "../../../../../dist/core/battle/rng.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { silence, stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { fixtureBattle, spawn } from "../../../../helpers/unit.js";
import { unit } from "../../../../helpers/action-fixture.js";

const tables = await loadTables();
const profile = {elite: 2, level: 70, potential: 5, trust: 100, module: {id: "uniequip_002_frncat", level: 3}, skillIndex: 0, skillLevel: 10};
function setup(configuration = profile, position = [1, 0]) {
    const actor = spawn(fixtureBattle(), create(resolve(configuration, tables)), [0,0], {
        occupancy: {tile: [0,0], direction: "RIGHT"}, facing: {direction: "RIGHT"},
    });
    const {definition} = unit(1, {hp: 10000, blockable: {volume: 1, restrictions: []}});
    const enemy = spawn(actor.state, definition, position);
    return {state: enemy.state, host: actor.ref, enemy: enemy.ref};
}
function through(state, tick) {
    for (let i = state.tick + 1; i <= tick; i++) state = advanceActions({...state, tick: i});
    return state;
}

test("Mousse resolves module and talent stages, potential and skill unlocks", () => {
    const build = overrides => resolve({...profile, ...overrides}, tables);
    assert.equal(build({}).doubleChance, 0.28);
    assert.equal(build({module: {...profile.module, level: 2}, potential: 1}).doubleChance, 0.23);
    assert.equal(build({module: null, elite: 0, level: 1, skillLevel: 1}).doubleChance, 0);
    assert.throws(() => build({level: 39}));
    assert.throws(() => build({module: null, elite: 0, level: 1, skillLevel: 1, skillIndex: 1}));
});

test("Mousse's double strike releases twice, with two ordinary SP gains or one charged scratch", () => {
    for (const charged of [false, true]) {
        const {host, enemy, state: initial} = setup();
        let state = charged ? skills.modify(initial, host, 4, false).state : initial;
        state = through(advanceActions(state), 32);
        const hits = state.events.filter(e => e.type === "DAMAGE");
        const attack = 644 + 35 + 26 + 35;
        assert.equal(hits.length, 2);
        assert.ok(hits[0].tick < hits[1].tick);
        assert.deepEqual(hits.map(hit => [hit.damageType, hit.amount]), Array(2).fill(["ARTS", attack * (charged ? 1.75 : 1)]));
        assert.equal(host.get(state).skill.sp.value, charged ? 0 : 2);
        assert.equal(state.events.some(e => e.type === "SKILL_ACTIVATED" || e.type === "SKILL_ENDED"), false);
        assert.equal(resolveAttack(state, enemy.get(state)), charged ? 6 : 10);
        if (charged) {
            state = remove(state, host, {reason: "RETREAT"});
            state = effects.advance({...state, tick: hits[0].tick + 150});
            assert.equal(resolveAttack(state, enemy.get(state)), 6);
            state = effects.advance({...state, tick: hits[1].tick + 150});
            assert.equal(resolveAttack(state, enemy.get(state)), 10);
        }
    }
});

test("Mousse rolls once when a targeted swing is prepared, but does not pay S1 until start", () => {
    const { host, state: initial } = setup();
    const fueled = skills.modify(initial, host, 4, false).state;
    const action = host.get(fueled).action.actions.get("normal-attack").ref;
    const rolled = rng.chance(fueled, resolve(profile, tables).doubleChance);
    const started = actions.start(fueled, action);
    assert.notEqual(started.value, null);
    assert.equal(started.state.execution.rngState, rolled.state.execution.rngState);
    assert.deepEqual(started.value.get(started.state).state.clock.timing.definition.triggers.map(t => t.offsetTicks),
        rolled.value ? [11, 19] : [14]);
    assert.equal(host.get(started.state).skill.sp.value, 4);

    const cancelled = actions.cancel(started.state, started.value, "INTERRUPTED");
    assert.equal(cancelled.execution.rngState, rolled.state.execution.rngState);
    assert.equal(host.get(cancelled).skill.sp.value, 4);
    assert.equal(started.value.get(cancelled), undefined);

    const advanced = actions.advance(started.state, started.value);
    assert.equal(advanced.execution.rngState, rolled.state.execution.rngState);
    assert.equal(host.get(advanced).skill.sp.value, 0);

    const idle = setup(profile, [20, 0]);
    const idleState = advanceActions(idle.state);
    assert.equal(idleState.execution.rngState, idle.state.execution.rngState);
    assert.equal(idle.host.get(idleState).action.actions.get("normal-attack").execution, null);

    const noTalent = setup({ ...profile, module: null, elite: 0, level: 1, skillLevel: 1 });
    const normal = advanceActions(noTalent.state);
    assert.equal(normal.execution.rngState, noTalent.state.execution.rngState);
    assert.deepEqual(noTalent.host.get(normal).action.actions.get("normal-attack").execution.state.clock.timing.definition.triggers.map(t => t.offsetTicks), [14]);
});

test("Mousse loses the pending full release and its ACTION SP when stunned after the first hit", () => {
    const { host, state: initial } = setup();
    let state = through(advanceActions(initial), 14);
    assert.equal(state.events.filter(e => e.type === "DAMAGE").length, 1);
    assert.equal(host.get(state).skill.sp.value, 1);
    state = effects.install(state, host, stun, {
        source: null, scopes: [], resistable: false, expiration: { type: "INFINITE" }, enabled: true,
    }).state;
    state = through(state, 32);
    assert.equal(state.events.filter(e => e.type === "DAMAGE").length, 1);
    assert.equal(state.events.filter(e => e.type === "ACTION_RELEASED").length, 1);
    assert.equal(host.get(state).skill.sp.value, 1);
});

test("silence prevents scratch from consuming SP and applying its debuff", () => {
    const {host, enemy, state: initial} = setup();
    let state = skills.modify(initial, host, 4, false).state;
    state = effects.install(state, host, silence, {source: null, scopes: [], resistable: false, expiration: {type: "INFINITE"}, enabled: true}).state;
    state = through(advanceActions(state), 30);
    assert.equal(host.get(state).skill.sp.value, 4);
    assert.equal(resolveAttack(state, enemy.get(state)), 10);
});

test("Mousse's X module follows block acquisition and release, while Feral restores both attributes on expiration", () => {
    const {host, enemy, state: initial} = setup({...profile, skillIndex: 1}, [0.5, 0]);
    let state = initial;
    assert.equal(actions.resolveSpeed(host.get(state)), 108);
    state = blocking.acquire(state, host, enemy);
    assert.equal(actions.resolveSpeed(host.get(state)), 100);
    state = blocking.release(state, blocking.relations(state));
    assert.equal(actions.resolveSpeed(host.get(state)), 108);
    const baseAtk = resolveAttack(state, host.get(state));
    const baseDef = resolveDefense(state, host.get(state));
    state = skills.modify(state, host, 80, false).state;
    state = skills.activate(state, skills.ref(host.get(state).skill), null).state;
    assert.equal(resolveAttack(state, host.get(state)), baseAtk * 1.75);
    assert.equal(resolveDefense(state, host.get(state)), baseDef * 1.75);
    state = skills.advance({...state, tick: 1200}, host);
    assert.equal(resolveAttack(state, host.get(state)), baseAtk);
    assert.equal(resolveDefense(state, host.get(state)), baseDef);
});
