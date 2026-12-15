// Contract: [Mystic caster charge (Indigo)](../../../../../../../docs/content/operators/caster/mystic-caster/indigo.md).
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

test("Mystic caster stored energy survives a charging interruption and augments the next shot", () => {
    const p = resolve(profile, tables);
    const source = setup(p);
    const charge = state => source.ref.get(state).action.actions.get("indigo/charge");
    let state = advanceUntil(source.state, s => charge(s).state.energy === p.maxEnergy - 1, 360);
    const previous = charge(state).execution;
    state = advanceUntil(state, s => charge(s).execution !== null && charge(s).execution.ref !== previous?.ref, 110);
    const charging = charge(state).execution;
    const active = chargeAndActivate(state, source.ref, 100);
    state = active.state;
    assert.equal(charging.ref.get(state), undefined);
    assert.equal(charge(state).state.energy, p.maxEnergy - 1);
    state = advanceUntil(state, s => charge(s).state.energy === p.maxEnergy, 110);
    state = advanceTo(state, state.tick + 110);
    assert.equal(charge(state).state.energy, p.maxEnergy);
    const victim = enemy(state, [3, 1]);
    state = advanceUntil(victim.state, s => projectiles.all(s).some(() => true), 110);
    assert.equal(projectiles.all(state).toArray().length, p.maxEnergy + 1);
    assert.equal(charge(state).state.energy, 0);
});

test("An interrupted charge spends the same interval as a normal attack without storing energy", () => {
    const source = setup(resolve(profile, tables));
    const action = (state, id) => source.ref.get(state).action.actions.get(id);
    const started = advanceTo(source.state, 1);
    const charge = action(started, "indigo/charge");
    const cancelled = actions.cancel(started, charge.execution.ref, "INTERRUPTED");
    const victim = enemy(cancelled, [3, 1]);
    const ready = advanceTo(victim.state, Math.ceil(charge.cooldown.readyAtTick));
    assert.equal(action(ready, "normal-attack").execution, null);
    const next = advanceTo(ready, ready.tick + 1);
    assert.equal(action(next, "normal-attack").execution.startedAtTick, ready.tick);
    const fired = advanceUntil(next, state => projectiles.all(state).some(() => true), 60);
    assert.equal(projectiles.all(fired).toArray().length, 1);
});
