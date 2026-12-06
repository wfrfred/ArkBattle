import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { create } from "../../../../../dist/content/operators/sniper/artilleryman/meteorite/unit.js";
import { resolve } from "../../../../../dist/content/operators/sniper/artilleryman/meteorite/parameters.js";
import * as rng from "../../../../../dist/core/common/rng.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { remove, setHook, update } from "../../../../../dist/core/unit/index.js";
import { activationStarted, modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { battle } from "../../../../helpers/battle.js";
import { spawn } from "../../../../helpers/unit.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const tables = await loadTables();
const base = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleY = { id: "uniequip_002_meteo", level: 3 };
function setup(config = {}, rngState = 1) {
    const parameters = resolve({ ...base, ...config }, tables);
    return { ...spawn(battle([], { rngState }), create(parameters), [2,1], { occupancy: { tile: [2,1], direction: "RIGHT" }, facing: { direction: "RIGHT" } }), parameters };
}
function enemy(state, position, layer = "GROUND", taunt = 0, defense = 0) {
    return spawn(state, {
        id: "enemy", hooks: Hooks.empty(),
        classification: { type: "ENEMY", side: "ENEMY", rank: "NORMAL", filterTags: [] },
        targetable: { category: "DEFAULT", taunt: attribute(taunt, -2, 2), restrictions: [] },
        layer: { type: layer }, hitbox: { shape: { type: "CIRCLE", offset: [0,0], radius: 0.1 } },
        vitality: vitality(10000, { defense: attribute(defense) }),
    }, position);
}
function hit(state) {
    for (let i = 0; i < 150; i++) {
        state = step(state, []);
        if (state.events.some(e => e.type === "DAMAGE")) return state;
    }
    assert.fail("expected a shell impact");
}

test("Meteorite parses ART-Y fixed armor penetration and talent", () => {
    const p = resolve({ ...base, module: moduleY }, tables);
    assert.equal(p.penetration, 100);
    assert.equal(p.talent.chance, 0.5);
    assert.throws(() => resolve({ ...base, trust: 0, module: moduleY }, tables));
});
test("Meteorite S1 expands radius and samples one ATK bonus across all struck targets", () => {
    const host = setup({ module: moduleY }, 8);
    const main = enemy(host.state, [4,1], "GROUND", 2, 200);
    const side = enemy(main.state, [5.75,1], "AIR", 0, 200);
    const distant = enemy(side.state, [6.5,1], "GROUND", 0, 200);
    const fueled = modify(distant.state, host.ref, 3, false).state;
    const state = hit(fueled);
    const damage = state.events.filter(e => e.type === "DAMAGE");
    assert.equal(damage.length, 2);
    assert.equal(damage[0].targetUnitId, main.ref.id);
    assert.equal(damage[1].targetUnitId, side.ref.id);
    assert.equal(damage[0].amount, damage[1].amount);
    const expected = host.parameters.attributes.attack * 2.15;
    assert.ok(Math.abs(damage[0].amount - (expected * 1.6 - 100)) < 1e-6);
    const draw = rng.chance(8, host.parameters.talent.chance);
    assert.equal(draw.value, true);
    assert.equal(state.execution.rngState, draw.state);
    assert.equal(distant.ref.get(state).vitality.health.hp, 10000);
});
test("Meteorite's charged S1 waits for a target, then selects it after activation hooks", () => {
    const host = setup();
    let state = modify(host.state, host.ref, 3, false).state;
    state = step(state, [{type: "SKILL", operation: "ACTIVATE", ref: host.ref}]);
    assert.equal(host.ref.get(state).skill.activation, null);
    assert.equal(host.ref.get(state).skill.sp.value, 3);
    const slot = host.ref.get(state).action.actions.get("normal-attack").ref;
    assert.equal(slot.get(state).execution, null);
    assert.equal(state.events.some(e => e.type === "SKILL_ACTIVATED"), false);
    const main = enemy(state, [4,1], "GROUND", 2);
    const fallback = enemy(main.state, [4,2]);
    state = update(fallback.state, host.ref, setHook(activationStarted, {
        id: "remove-target",
        priority: 0,
        invoke: (battle) => ({
            state: remove(battle, main.ref, {reason: "DEATH", killer: null}),
            value: undefined,
        }),
    }));
    state = step(state, []);
    const current = slot.get(state).execution;
    assert.equal(current.state.round.data.activation, host.ref.get(state).skill.activation.ref);
    assert.deepEqual(current.state.round.targets, [fallback.ref]);
    state = hit(state);
    assert.equal(state.events.filter(e => e.type === "DAMAGE")[0].targetUnitId, fallback.ref.id);
    assert.equal(host.ref.get(state).skill.sp.value, 0);
});

test("Meteorite S2 requires a target, prefers air, reduces DEF before the blast and expires", () => {
    const host = setup({ skillIndex: 1, module: moduleY });
    let state = modify(host.state, host.ref, 20, false).state;
    state = step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    assert.equal(host.ref.get(state).skill.sp.value, 20);
    const ground = enemy(state, [3,1], "GROUND", 2, 500);
    const air = enemy(ground.state, [5,1], "AIR", 0, 500);
    const nearby = enemy(air.state, [5.7,1], "GROUND", 0, 500);
    state = step(nearby.state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    state = hit(state);
    const hits = state.events.filter(e => e.type === "DAMAGE");
    assert.equal(hits.length, 2);
    assert.equal(hits[0].targetUnitId, air.ref.id);
    assert.equal(resolveDefense(state, air.ref.get(state)), 170);
    assert.equal(resolveDefense(state, nearby.ref.get(state)), 170);
    const expected = host.parameters.attributes.attack * 3;
    assert.ok(Math.abs(hits[0].amount - (expected - 70)) < 1e-6);
    assert.equal(forHost(state, ground.ref).some(e => e.definition.id === "meteorite/high-explosive-shell"), false);
    for (let i = 0; i < 301; i++) state = step(state, []);
    assert.equal(resolveDefense(state, air.ref.get(state)), 500);
});

test("Meteorite's normal/S1 splash survives the selected enemy dying in flight, unlike S2", () => {
    for (const mode of ["normal", "S1", "S2"]) {
        const host = setup({ skillIndex: mode === "S2" ? 1 : 0 });
        const main = enemy(host.state, [4,1], "GROUND", 2);
        const nearby = enemy(main.state, [4.8,1], "GROUND", 0, 500);
        let state = nearby.state;
        if (mode === "S1") state = modify(state, host.ref, 3, false).state;
        if (mode === "S2") {
            state = modify(state, host.ref, 20, false).state;
            state = step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
        }
        const expected = mode === "normal" ? "projectile_meteo" : `projectile_meteo_${mode.toLowerCase()}`;
        for (let i = 0; i < 80 && !projectiles.all(state).some(p => p.definition.id === expected); i++) {
            state = step(state, []);
        }
        assert.ok(projectiles.all(state).some(p => p.definition.id === expected), mode);
        state = remove(state, main.ref, { reason: "DEATH", killer: null });
        // No second shot can contaminate the results, but the first shell still exists.
        state = remove(state, host.ref, { reason: "RETREAT" });
        for (let i = 0; i < 60; i++) state = step(state, []);
        assert.equal(projectiles.all(state).some(p => p.definition.id === expected), false);
        const receiver = nearby.ref.get(state);
        if (mode === "S2") {
            assert.equal(receiver.vitality.health.hp, 10000);
            assert.equal(resolveDefense(state, receiver), 500);
        } else {
            assert.ok(receiver.vitality.health.hp < 10000, mode);
        }
    }
});

test("Meteorite's ordinary projectile retains cached ATK but loses module penetration after retreat", () => {
    const host = setup({ module: moduleY }, 8);
    const target = enemy(host.state, [4,1], "GROUND", 0, 500);
    let state = target.state;
    for (let i = 0; i < 80 && !projectiles.all(state).some(p => p.definition.id === "projectile_meteo"); i++) {
        state = step(state, []);
    }
    assert.ok(projectiles.all(state).some(p => p.definition.id === "projectile_meteo"));
    const base = host.parameters.attributes.attack * (1 + host.parameters.talent.attack);
    const inField = hit(state);
    const withdrawn = hit(remove(state, host.ref, {reason: "RETREAT"}));
    const amount = result => result.events.find(e => e.type === "DAMAGE").amount;
    assert.ok(Math.abs(amount(inField) - (base - 400)) < 1e-6);
    assert.ok(Math.abs(amount(withdrawn) - (base - 500)) < 1e-6);
    assert.equal(target.ref.get(withdrawn).vitality.health.hp, 10000 - amount(withdrawn));
});
