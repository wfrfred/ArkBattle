// Contract: [Mech-accord caster drone (Click)](../../../../../docs/content/operators/caster/mech-accord-caster/click.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/caster/mech-accord-caster/click/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/mech-accord-caster/click/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceUntil, chargeAndActivate, placeOperator, target as spawnTarget } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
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

const moduleY = { id: "uniequip_002_cammou", level: 3 };

test("Drone damage ramps on successive launches at one target, caps, and resets on switching targets", () => {
    const parameters = resolve({ ...profile, module: moduleY }, tables);
    const source = setup(parameters);
    const first = enemy(source.state, [3, 1]);
    const active = chargeAndActivate(first.state, source.ref, 100);
    const attack = resolveAttack(active.state, source.ref.get(active.state));
    let state = active.state;
    const impacts = [];
    for (let i = 0; i < 9; i++) {
        state = advanceUntil(state, s => s.events.filter(e => e.type === "DAMAGE").length === 2, 110);
        impacts.push(state.events.filter(e => e.type === "DAMAGE").map(e => Math.round(e.amount * 100)));
        state = step(state, []);
    }
    const volley = scale => [attack, attack * scale].map(n => Math.round(n * 100));
    assert.deepEqual(impacts[0], volley(parameters.initialScale));
    assert.deepEqual(impacts[1], volley(parameters.initialScale + parameters.scalePerStack));
    assert.deepEqual(impacts.slice(-2), [volley(parameters.maxScale), volley(parameters.maxScale)]);
    const second = enemy(state, [2, 1], 1);
    state = advanceUntil(second.state, (s) =>
        s.events.some((e) => e.type === "DAMAGE" && e.targetUnitId === second.ref.id),
        110,
    );
    assert.ok(Math.abs(100000 - second.ref.get(state).vitality.health.hp - attack * 1.2) < 1e-7);
});
