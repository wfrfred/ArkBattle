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
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { receiving } from "../../../../../dist/core/battle/resource/hp/decrease.js";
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
        side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(taunt, -2, 2), restrictions: [] },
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

function launched(state, id = "projectile_meteo_s2") {
    for (let i = 0; i < 80; i++) {
        const shot = projectiles.all(state).find(p => p.definition.id === id);
        if (shot !== undefined) return { state, ref: shot.ref };
        state = step(state, []);
    }
    assert.fail(`expected ${id}`);
}

function activateS2(state, host) {
    return step(modify(state, host, 20, true).state, [{ type: "SKILL", operation: "ACTIVATE", ref: host }]);
}

function until(state, tick) {
    while (state.tick < tick) state = step(state, []);
    return state;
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

test("Meteorite S2 waits for its animation budget even when its shell reaches the target first", () => {
    const host = setup({ skillIndex: 1 });
    const main = enemy(host.state, [3,1]);
    const shot = launched(activateS2(main.state, host.ref));
    const skill = host.ref.get(shot.state).skill.activation.ref;
    const cast = host.ref.get(shot.state).action.actions.get("cast-high-explosive").execution.ref;
    const finishAt = cast.get(shot.state).state.clock.timing.finishAtTick;
    const normal = host.ref.get(shot.state).action.actions.get("normal-attack").ref;
    assert.equal(cast.get(shot.state).state.round.data.shot, shot.ref);
    let state = step(shot.state, []);
    assert.ok(Math.abs(shot.ref.get(state).position[0] - shot.ref.get(shot.state).position[0] - 8/30) < 1e-6);
    state = hit(state);
    assert.ok(state.tick <= finishAt);
    assert.equal(shot.ref.get(state), undefined);
    assert.equal(skill.get(state).lifecycle, "ACTIVE");
    assert.equal(cast.get(state).lifecycle, "ACTIVE");
    assert.equal(normal.get(state).execution, null);
    state = until(state, finishAt + 1);
    assert.equal(skill.get(state), undefined);
    assert.equal(cast.get(state), undefined);
    assert.notEqual(normal.get(state).execution, null);
});

test("Meteorite S2 keeps its activation, action and SP lock beyond the budget until its own shell completes", () => {
    const host = setup({ skillIndex: 1 });
    const main = enemy(host.state, [5,1]);
    const shot = launched(activateS2(main.state, host.ref));
    const skill = host.ref.get(shot.state).skill.activation.ref;
    const cast = host.ref.get(shot.state).action.actions.get("cast-high-explosive").execution.ref;
    const finishAt = cast.get(shot.state).state.clock.timing.finishAtTick;
    const normal = host.ref.get(shot.state).action.actions.get("normal-attack").ref;
    let state = projectiles.setMoveContribution(shot.state, shot.ref, { id: "hold", group: null, value: 0 });
    state = until(state, finishAt + 80);
    assert.equal(skill.get(state).lifecycle, "ACTIVE");
    assert.equal(cast.get(state).lifecycle, "ACTIVE");
    assert.equal(shot.ref.get(state).lifecycle, "ACTIVE");
    assert.equal(normal.get(state).execution, null);
    assert.equal(host.ref.get(state).skill.sp.value, 0);
    assert.equal(modify(state, host.ref, 1, false).value.type, "REJECTED");
    assert.equal(main.ref.get(state).vitality.health.hp, 10000);
    state = hit(projectiles.removeMoveContribution(state, shot.ref, "hold"));
    assert.equal(shot.ref.get(state), undefined);
    assert.equal(host.ref.get(state).skill.activation.ref, skill);
    state = step(state, []);
    assert.equal(skill.get(state), undefined);
    assert.equal(cast.get(state), undefined);
    assert.notEqual(normal.get(state).execution, null);
    state = until(state, state.tick + 40);
    assert.ok(host.ref.get(state).skill.sp.value > 0);
});

test("Meteorite S2 cancellation before release produces no shell, damage or DEF reduction", () => {
    const host = setup({ skillIndex: 1 });
    const main = enemy(host.state, [5,1], "GROUND", 0, 500);
    const state = activateS2(main.state, host.ref);
    const skill = host.ref.get(state).skill.activation.ref;
    const cast = host.ref.get(state).action.actions.get("cast-high-explosive").execution.ref;
    const cancelled = actions.cancel(state, cast, "INTERRUPTED");
    assert.equal(skill.get(cancelled), undefined);
    assert.equal(cast.get(cancelled), undefined);
    assert.equal(projectiles.all(cancelled).some(p=>p.definition.id === "projectile_meteo_s2"), false);
    assert.equal(main.ref.get(cancelled).vitality.health.hp, 10000);
    assert.equal(resolveDefense(cancelled, main.ref.get(cancelled)), 500);
});

test("Meteorite S2 clearance hits only the living main target and leaves an older ordinary shell alone", () => {
    for (const reason of ["action", "skill", "retreat"]) {
        const host = setup({ skillIndex: 1 });
        const main = enemy(host.state, [5,1], "GROUND", 2, 500);
        const nearby = enemy(main.state, [5.7,1], "GROUND", 0, 500);
        const ordinary = launched(nearby.state, "projectile_meteo");
        const held = projectiles.setMoveContribution(ordinary.state, ordinary.ref, {id:"hold",group:null,value:0});
        const shot = launched(activateS2(held, host.ref));
        const skill = host.ref.get(shot.state).skill.activation.ref;
        const cast = host.ref.get(shot.state).action.actions.get("cast-high-explosive").execution.ref;
        const state = reason === "action"
            ? actions.cancel(shot.state, cast, "INTERRUPTED")
            : reason === "skill"
                ? skills.cancel(shot.state, skill, "INTERRUPTED")
                : remove(shot.state, host.ref, { reason: "RETREAT" });
        assert.equal(shot.ref.get(state), undefined, reason);
        assert.equal(skill.get(state), undefined, reason);
        assert.equal(cast.get(state), undefined, reason);
        assert.equal(ordinary.ref.get(state).lifecycle, "ACTIVE", reason);
        const hits = state.events.filter(e=>e.type==="DAMAGE");
        assert.equal(hits.length, 1, reason);
        assert.equal(hits[0].targetUnitId, main.ref.id, reason);
        assert.ok(main.ref.get(state).vitality.health.hp < 10000, reason);
        assert.equal(resolveDefense(state, main.ref.get(state)), 170, reason);
        assert.equal(nearby.ref.get(state).vitality.health.hp, 10000, reason);
        assert.equal(resolveDefense(state, nearby.ref.get(state)), 500, reason);
    }
});

test("Meteorite S2 elimination is not cast clearance and produces no early hit", () => {
    const host = setup({ skillIndex: 1 });
    const main = enemy(host.state, [5,1], "GROUND", 0, 500);
    const shot = launched(activateS2(main.state, host.ref));
    const activation = host.ref.get(shot.state).skill.activation.ref;
    const cast = host.ref.get(shot.state).action.actions.get("cast-high-explosive").execution.ref;
    const finishAt = cast.get(shot.state).state.clock.timing.finishAtTick;
    let state = projectiles.remove(shot.state, shot.ref, "ELIMINATED");
    assert.equal(activation.get(state).lifecycle, "ACTIVE");
    state = until(state, finishAt+1);
    assert.equal(activation.get(state), undefined);
    assert.equal(cast.get(state), undefined);
    assert.equal(main.ref.get(state).vitality.health.hp, 10000);
    assert.equal(resolveDefense(state, main.ref.get(state)), 500);
});

test("Meteorite S2 lifetime expiry performs the same main-only fallback as ordinary clearance", () => {
    const host = setup({ skillIndex: 1 });
    const main = enemy(host.state, [5,1], "GROUND", 2, 500);
    const nearby = enemy(main.state, [5.7,1], "GROUND", 0, 500);
    const shot = launched(activateS2(nearby.state, host.ref));
    let state = projectiles.update(shot.state, shot.ref, { position: [-200,1] });
    state = until(state, state.tick + 299);
    assert.equal(shot.ref.get(state).lifecycle, "ACTIVE");
    assert.equal(main.ref.get(state).vitality.health.hp, 10000);
    state = step(state, []);
    assert.equal(shot.ref.get(state), undefined);
    assert.deepEqual(state.events.filter(e => e.type === "DAMAGE").map(e => e.targetUnitId), [main.ref.id]);
    assert.equal(resolveDefense(state, main.ref.get(state)), 170);
    assert.equal(nearby.ref.get(state).vitality.health.hp, 10000);
    assert.equal(resolveDefense(state, nearby.ref.get(state)), 500);
});

test("Meteorite S2 reentrant clearance cannot cancel a later activation", () => {
    const host = setup({ skillIndex: 1 });
    const main = enemy(host.state, [5,1], "GROUND", 0, 500);
    const shot = launched(activateS2(main.state, host.ref));
    const oldActivation = host.ref.get(shot.state).skill.activation.ref;
    const oldCast = host.ref.get(shot.state).action.actions.get("cast-high-explosive").execution.ref;
    const hooked = update(shot.state, main.ref, setHook(receiving, {
        id: "start-new-skill-on-clear",
        priority: 0,
        invoke: (battle, _context, current) => {
            battle = skills.cancel(battle, oldActivation, "INTERRUPTED");
            battle = actions.cancel(battle, oldCast, "INTERRUPTED");
            battle = modify(battle, host.ref, 20, true).state;
            battle = skills.activate(battle, host.ref.get(battle).skill.ref, null).state;
            return { state: battle, value: current };
        },
    }));
    let state = skills.cancel(hooked, oldActivation, "INTERRUPTED");
    // The old action's ordinary Stop output may reenter; subsequent cleanup is
    // by exact old identity, not by the new activation or its cast slot.
    const current = host.ref.get(state).skill.activation;
    assert.ok(current !== null);
    assert.notEqual(current.ref, oldActivation);
    const currentCast = host.ref.get(state).action.actions.get("cast-high-explosive").execution.ref;
    assert.notEqual(currentCast, oldCast);
    assert.equal(currentCast.get(state).lifecycle, "ACTIVE");
    assert.equal(oldCast.get(state), undefined);
    assert.equal(shot.ref.get(state), undefined);
    assert.equal(state.events.filter(e=>e.type==="DAMAGE").length, 1);
    state = launched(state).state;
    assert.equal(currentCast.get(state).state.round.data.shot.get(state).lifecycle, "ACTIVE");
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
        const shot = projectiles.all(state).find(p => p.definition.id === expected);
        assert.ok(shot, mode);
        state = step(state, []);
        assert.ok(Math.abs(shot.ref.get(state).position[0] - shot.position[0] - 8/30) < 1e-6, mode);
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
