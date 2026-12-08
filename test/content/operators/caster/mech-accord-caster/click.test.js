// Contract: [Click](../../../../../docs/content/operators/caster/mech-accord-caster/click.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/caster/mech-accord-caster/click/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/mech-accord-caster/click/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, advanceUntil, chargeAndActivate, placeOperator, target as spawnTarget } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { setHook, update } from "../../../../../dist/core/unit/index.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { install, forHost } from "../../../../../dist/core/effect/index.js";
import { stun } from "../../../../../dist/core/effects/abnormal/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { next } from "../../../../../dist/core/common/rng.js";
import { targetFormula } from "../../../../../dist/core/battle/resource/hp/damage/index.js";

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

test("Click's released drone keeps attacking outside range while its caster is stunned and returns at skill end", () => {
    const parameters = resolve({ ...profile, skillIndex: 1 }, tables);
    const source = setup(parameters, 7);
    assert.deepEqual(source.ref.get(source.state).range.tiles, parameters.range);
    const first = enemy(source.state, [4, 1]);
    const active = chargeAndActivate(first.state, source.ref, 100);
    assert.deepEqual(source.ref.get(active.state).range.tiles, parameters.skill.range);
    const lock = (s) =>
        projectiles.all(s).find((p) => p.definition.id === "projectile_chr_cammou_funnel_s2");
    let state = advanceUntil(active.state, (s) => lock(s) !== undefined, 110);
    const drone = lock(state);
    assert.equal(drone.state.target, first.ref);
    state = advanceUntil(state, (s) => !projectiles.all(s).some((p) => p !== lock(s)), 110);
    state = update(state, first.ref, appear([7, 1]));
    state = install(state, source.ref, stun, {
        source: null,
        scopes: [],
        resistable: true,
        enabled: true,
        expiration: { type: "INFINITE" },
    }).state;
    const hp = first.ref.get(state).vitality.health.hp;
    state = advanceUntil(state, (s) => first.ref.get(s).vitality.health.hp < hp, 110);
    assert.equal(drone.ref.get(state).state.target, first.ref);
    state = skills.finish(state, active.value);
    assert.deepEqual(source.ref.get(state).range.tiles, parameters.range);
    assert.equal(drone.ref.get(state), undefined);
    const after = first.ref.get(state).vitality.health.hp;
    state = advanceTo(state, state.tick + 80);
    assert.equal(first.ref.get(state).vitality.health.hp, after);
});

test("Click's synchronized drone and body roll independently and apply stun before damage", () => {
    const parameters = resolve({ ...profile, skillIndex: 1 }, tables);
    const source = setup(parameters, 1);
    const victim = enemy(source.state, [3, 1]);
    const impacts = [];
    let state = update(victim.state, victim.ref, setHook(targetFormula, {
        id: "observe-stun", priority: 0,
        invoke(battle, _context, value) {
            const stuns = forHost(battle, victim.ref).filter(effect => effect.definition === stun).toArray();
            impacts.push(stuns.length);
            return { state: battle, value };
        },
    }));
    state = chargeAndActivate(state, source.ref, 100).state;
    const droneDraw = next(state.execution.rngState);
    const bodyDraw = next(droneDraw.state);
    assert.ok(droneDraw.value >= parameters.skill.stunChance && bodyDraw.value < parameters.skill.stunChance);
    state = advanceUntil(state, () => impacts.length === 2, 110);
    assert.deepEqual(impacts, [0, 1]);
    assert.equal(state.execution.rngState, bodyDraw.state);
});
