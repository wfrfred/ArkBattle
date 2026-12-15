// Contract: [Mech-accord caster](../../../../../../../docs/content/operators/caster/mech-accord-caster/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/caster/mech-accord-caster/click/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/mech-accord-caster/click/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, advanceUntil, chargeAndActivate, chargeAndRequest, near, placeOperator, target as spawnTarget } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { appear, disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { stun } from "../../../../../dist/core/effects/abnormal/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { resolve as resolveKjera } from "../../../../../dist/content/operators/caster/mech-accord-caster/kjera/parameters.js";
import { create as createKjera } from "../../../../../dist/content/operators/caster/mech-accord-caster/kjera/unit.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { resolve as resolveDecadenza } from "../../../../../dist/content/operators/caster/mech-accord-caster/lappland-the-decadenza/parameters.js";
import { create as createDecadenza } from "../../../../../dist/content/operators/caster/mech-accord-caster/lappland-the-decadenza/unit.js";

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

test("A released drone keeps attacking outside range while its caster is stunned and returns at skill end", () => {
    const parameters = resolve({ ...profile, skillIndex: 1 }, tables);
    const source = setup(parameters, 7);
    const first = enemy(source.state, [4, 1]);
    const active = chargeAndActivate(first.state, source.ref, 100);
    const lock = (s) =>
        projectiles.all(s).find((p) => p.definition.id === "projectile_chr_cammou_funnel_s2");
    let state = advanceUntil(active.state, (s) => lock(s) !== undefined, 110);
    const drone = lock(state);
    state = advanceUntil(state, (s) => !projectiles.all(s).some((p) => p !== lock(s)), 110);
    state = update(state, first.ref, appear([7, 1]));
    state = install(state, source.ref, stun, {
        source: null,
        scopes: [],
        resistable: true,
        durable: false,
        enabled: true,
        expiration: { type: "INFINITE" },
    }).state;
    const hp = first.ref.get(state).vitality.health.hp;
    state = advanceUntil(state, (s) => first.ref.get(s).vitality.health.hp < hp, 110);
    state = skills.finish(state, active.value);
    assert.equal(drone.ref.get(state), undefined);
    const after = first.ref.get(state).vitality.health.hp;
    state = advanceTo(state, state.tick + 80);
    assert.equal(first.ref.get(state).vitality.health.hp, after);
});

test("Multiple remote slots retain their own consecutive-target stacks", () => {
    const parameters = resolveKjera({ ...profile, skillIndex: 1 }, tables);
    const source = placeOperator(battle(), createKjera(parameters), [1, 1]);
    const first = enemy(source.state, [3, 1]);
    let state = advanceUntil(first.state, s =>
        s.events.filter(e => e.type === "DAMAGE").length === 2,
        110,
    );
    const locks = s => projectiles.all(s).filter(p => p.definition.id.startsWith("projectile_chr_kjera_funnel_s2")).toArray();
    state = chargeAndRequest(state, source.ref, 100);
    state = advanceUntil(state, s => locks(s).length === 2, 110);
    const multiplier = state.events.filter(e => e.type === "DAMAGE").map(e => e.amount / resolveAttack(state, source.ref.get(state)));
    multiplier.sort((a, b) => a - b);
    near(multiplier[0], 0.20);
    near(multiplier[1], 0.35);

    const second = enemy(state, [2, 1], 1);
    state = advanceUntil(second.state, s => projectiles.all(s).some(p => p.definition.id === "projectile_chr_kjera_s2" && p.state.target === second.ref), 110);
    assert.deepEqual(locks(state).map(p => p.state.target), [first.ref, first.ref]);

    state = update(state, first.ref, disappear());
    state = advanceUntil(state, s => locks(s).length === 2 &&
        locks(s).every(p => p.state.target === second.ref), 110);
    const switched = state.events.filter(e => e.type === "DAMAGE").map(e => e.amount / resolveAttack(state, source.ref.get(state)));
    assert.ok(switched.length >= 2 && switched.slice(0, 2).every(scale => Math.abs(scale - 0.20) < 1e-7));
});

test("FUN-X ordinary drones share one advance per volley and only slot zero carries it into independent attacks", () => {
    const p = resolveDecadenza(
        { ...profile, module: { id: "uniequip_002_whitw2", level: 1 } },
        tables,
    );
    const source = placeOperator(battle(), createDecadenza(p), [1, 1]);
    const victim = enemy(source.state, [3, 1]);
    const scales = (state) =>
        state.events
            .filter((e) => e.type === "DAMAGE")
            .map((e) => e.amount / resolveAttack(state, source.ref.get(state)));
    let state = victim.state;
    for (const expected of [0.35, 0.5]) {
        state = advanceUntil(state, (s) => scales(s).length === 3, 60);
        const [body, first, second] = scales(state);
        near(body, 1);
        near(first, expected);
        near(second, expected);
    }
    state = step(state, []);
    state = chargeAndRequest(state, source.ref, 100);
    const [first, second] = scales(state);
    near(first, 0.65);
    near(second, 0.35);
});
