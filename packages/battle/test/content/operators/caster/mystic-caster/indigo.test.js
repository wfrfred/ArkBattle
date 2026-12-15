// Contract: [Indigo](../../../../../../../docs/content/operators/caster/mystic-caster/indigo.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/caster/mystic-caster/indigo/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/mystic-caster/indigo/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, advanceUntil, chargeAndActivate, placeOperator, target as spawnTarget } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { install, forHost, remove } from "../../../../../dist/core/effect/index.js";
import { bind, disarm } from "../../../../../dist/core/effects/abnormal/index.js";
import { next } from "../../../../../dist/core/common/rng.js";
import { step } from "../../../../../dist/core/battle/index.js";

const profile = { elite: 2, level: 70, skillIndex: 0, skillLevel: 10, potential: 1, trust: 100, module: null };

function setup(parameters, rngState = 7) {
    return placeOperator(battle([], { rngState }), create(parameters), [1, 1]);
}
function enemy(state, position, taunt = 0) {
    return spawnTarget(state, position, {
        layer: { type: "AIR" }, vitality: vitality(100000),
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(taunt, -2, 2), restrictions: [] },
    });
}

test("Indigo independently rolls bind on each energy and avoids already bound targets", () => {
    const p = resolve(profile, tables);
    const source = setup(p, 1);
    const charge = state => source.ref.get(state).action.actions.get("indigo/charge");
    let state = advanceUntil(source.state, s => charge(s).state.energy === 3, 360);
    const victim = enemy(state, [3, 1], 2);
    state = victim.state;
    state = advanceUntil(state, s => projectiles.all(s).some(() => true), 110);
    let seed = state.execution.rngState;
    let expectedBinds = 0;
    for (let i = 0; i < 4; i++) {
        const draw = next(seed);
        seed = draw.state;
        if (draw.value < p.talent.chance) expectedBinds++;
    }
    assert.ok(expectedBinds > 0 && expectedBinds < 4);
    state = advanceUntil(state, s => s.events.filter(e => e.type === "DAMAGE").length === 4, 110);
    assert.equal(forHost(state, victim.ref).filter(effect => effect.definition === bind).toArray().length, expectedBinds);
    assert.equal(state.execution.rngState, seed);

    const other = enemy(state, [2, 0]);
    state = advanceUntil(other.state, s => projectiles.all(s).some(() => true), 110);
    assert.ok(projectiles.all(state).toArray().every(shot => shot.state.target === other.ref));
});

test("Labyrinth checks binding every skill tick but waits one damage period per newly eligible target", () => {
    const p = resolve({ ...profile, skillIndex: 1 }, tables);
    const source = setup(p);
    const first = enemy(source.state, [3, 1]);
    const second = enemy(first.state, [2, 0]);
    const effect = { source: null, scopes: [], resistable: false, durable: false, enabled: true, expiration: { type: "INFINITE" } };
    let state = install(second.state, source.ref, disarm, effect).state;
    const held = install(state, first.ref, bind, effect);
    state = chargeAndActivate(held.state, source.ref, 100).state;
    const start = state.tick;
    const interval = p.skill.damageInterval;
    const hp = target => target.get(state).vitality.health.hp;
    state = advanceTo(state, start + 5);
    state = install(state, second.ref, bind, effect).state;
    state = advanceTo(state, start + interval);
    assert.equal(hp(first.ref), 100000);
    assert.equal(hp(second.ref), 100000);
    state = step(state, []);
    assert.ok(hp(first.ref) < 100000);
    assert.equal(hp(second.ref), 100000);
    state = advanceTo(state, start + 5 + interval);
    state = step(state, []);
    assert.equal(hp(second.ref), hp(first.ref));

    state = advanceTo(state, start + 2 * interval);
    const before = hp(first.ref);
    state = remove(state, held.value);
    state = step(state, []);
    assert.equal(hp(first.ref), before);
    state = install(state, first.ref, bind, effect).state;
    state = advanceTo(state, state.tick + interval);
    assert.equal(hp(first.ref), before);
    state = step(state, []);
    assert.ok(hp(first.ref) < before);
});

test("Indigo S2 charging keeps its cached execution budget after a release and an attack speed increase", () => {
    const source = setup(resolve({ ...profile, skillIndex: 1 }, tables));
    const charge = state => source.ref.get(state).action.actions.get("indigo/charge");
    let state = chargeAndActivate(source.state, source.ref, 100).state;
    state = update(state, source.ref, actions.setSpeedRange({ min: 100, max: 100 }));
    const period = actions.resolveAttackPeriod(source.ref.get(state));
    assert.ok(period > 12);
    state = step(state, []);
    const execution = charge(state).execution;
    state = advanceUntil(state, s => s.events.some(e => e.type === "ACTION_RELEASED"), 110);
    assert.equal(state.events.find(e => e.type === "ACTION_RELEASED").tick, execution.startedAtTick + 12);
    assert.equal(charge(state).state.energy, 1);
    state = update(state, source.ref, actions.setSpeedRange({ min: 600, max: 600 }));
    const finishAt = execution.startedAtTick + Math.round(period);
    assert.ok(charge(state).cooldown.readyAtTick < finishAt);
    while (state.tick < finishAt) {
        state = step(state, []);
        assert.ok(execution.ref.get(state));
    }
    state = step(state, []);
    assert.equal(execution.ref.get(state), undefined);
});
