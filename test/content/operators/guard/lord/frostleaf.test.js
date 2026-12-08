// Contract: [Content](../../../../../docs/architecture/content.md), [Resource](../../../../../docs/architecture/resource.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { create } from "../../../../../dist/content/operators/guard/lord/frostleaf/unit.js";
import { resolve } from "../../../../../dist/content/operators/guard/lord/frostleaf/parameters.js";
import { isContentEvent, step } from "../../../../../dist/core/battle/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import { advance as block } from "../../../../../dist/core/battle/blocking/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import * as control from "../../../../../dist/core/effects/abnormal/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as projectile from "../../../../../dist/core/projectile/index.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveSpeed, resolveAttackPeriod } from "../../../../../dist/core/unit/capability/action/index.js";
import * as attribute from "../../../../../dist/core/unit/attribute.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { spawn } from "../../../../helpers/unit.js";
import { attribute as stat, vitality } from "../../../../helpers/attribute.js";

const tables = await loadTables();
const base = { elite: 2, level: 70, potential: 1, skillIndex: 0, skillLevel: 10, trust: 100, module: null };
const moduleX = { id: "uniequip_002_frostl", level: 3 };
function setup(config = {}, rngState = 7) {
    const state = battle([], { rngState });
    return spawn(state, create(resolve({ ...base, ...config }, tables)), [2, 1], {
        occupancy: { tile: [2, 1], direction: "RIGHT" }, facing: { direction: "RIGHT" },
    });
}
function spawnEnemy(state, position, { blockable = false, layer = "GROUND" } = {}) {
    return spawn(state, {
        id: "enemy", hooks: Hooks.empty(),
        side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: stat(0, -2, 2), restrictions: [] },
        layer: { type: layer }, hitbox: { shape: { type: "CIRCLE", offset: [0,0], radius: 0.1 } },
        vitality: vitality(10000),
        action: { speed: stat(100, 20), interval: stat(30), engagementAttack: null, definitions: [] },
        locomotion: { halfBodyWidth: 0, speed: stat(1), steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } },
        ...(blockable ? { blockable: { volume: 1, restrictions: [] } } : {}),
    }, position, { locomotion: { mode: "WALK" } });
}
function until(state, predicate) {
    for(let i = 0; i < 100; i++) {
        state = step(state, []);
        if (predicate(state)) return state;
    }
    assert.fail("expected combat result did not occur within 100 ticks");
}
function hit(state) {
    return until(state, current => current.events.some(e => e.type === "DAMAGE"));
}
function speed(state, reference) {
    const target = reference.get(state);
    return attribute.resolve(target.definition.locomotion.speed, target.locomotion.speed, state, target);
}

test("Frostleaf's talent changes attack interval and opens an additional tile for air attacks", () => {
    const e1 = setup({ elite: 1, level: 60, skillLevel: 7 });
    const e2 = setup();
    assert.equal(resolveAttackPeriod(e1.ref.get(e1.state)), 39);
    assert.ok(Math.abs(resolveAttackPeriod(e2.ref.get(e2.state)) - 43.5) < 1e-9);
    const config1 = resolve({ ...base, elite: 1, level: 60, skillLevel: 7 }, tables);
    assert.ok(!config1.range.some(([x,y]) => x === 2 && y === 1));
    const air = spawnEnemy(e2.state, [4,2], { layer: "AIR" });
    const state = hit(air.state);
    assert.equal(air.ref.get(state).vitality.health.hp, 10000 - 660 * 0.8);
});

test("Frostleaf prioritizes her blocked target and applies full melee damage directly", () => {
    const { state: initial } = setup();
    const air = spawnEnemy(initial, [4,1], { layer: "AIR" });
    const ground = spawnEnemy(air.state, [2.5,1], { blockable: true });
    const state = hit(block(ground.state));
    assert.equal(air.ref.get(state).vitality.health.hp, 10000);
    assert.equal(ground.ref.get(state).vitality.health.hp, 9340);
    assert.equal(state.events.some(e => e.type === "PROJECTILE_STOPPED"), false);
});

test("Frostleaf S1 waits for a swing, ignores ranged falloff, and applies its slow on impact after retreat", () => {
    const host = setup();
    let state = skill.modify(host.state, host.ref, 3, false).state;
    state = step(state, []);
    assert.equal(host.ref.get(state).skill.sp.value, 3);
    const enemy = spawnEnemy(state, [4,1]);
    state = until(enemy.state, current => projectile.all(current).some(p => p.definition.id === "projectile_frostl_s1"));
    assert.equal(speed(state, enemy.ref), 1);
    state = remove(state, host.ref, { reason: "RETREAT" });
    state = hit(state);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 9010);
    assert.equal(speed(state, enemy.ref), 0.5);
    state = until(state, current => speed(current, enemy.ref) === 1);
});

test("Frostleaf's S1 activates before attack-start and uses the skill projectile even for a blocked target", () => {
    const host = setup();
    const enemy = spawnEnemy(host.state, [2.5, 1], { blockable: true });
    let state = skill.modify(block(enemy.state), host.ref, 3, false).state;
    state = step(state, []);
    const activation = state.events.findIndex(event => event.type === "SKILL_ACTIVATED");
    const attack = state.events.findIndex(event => isContentEvent(event, attackStarted));
    assert.ok(activation >= 0 && attack > activation);
    assert.equal(state.events[attack].payload.targetUnitId, enemy.ref.id);
    const startedAtTick = state.tick;
    state = until(state, current => projectile.all(current).some(p => p.definition.id === "projectile_frostl_s1"));
    assert.equal(state.tick, startedAtTick + 16);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 10000);
    state = hit(state);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 9010);
    assert.equal(speed(state, enemy.ref), 0.5);
});

test("Frostleaf S2's guaranteed slow persists when bind misses and her module adds damage before the physical hit", () => {
    const host = setup({ skillIndex: 1, module: { ...moduleX, level: 1 } }, 1);
    const enemy = spawnEnemy(host.state, [4, 1]);
    let state = skill.modify(enemy.state, host.ref, 50, false).state;
    state = step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    assert.equal(resolveSpeed(host.ref.get(state)), 150);
    state = hit(state);
    const hits = state.events.filter(e => e.type === "DAMAGE");
    assert.deepEqual(hits.map(e => e.damageType), ["ARTS", "PHYSICAL"]);
    assert.ok(Math.abs(hits[0].amount - 69.4) < 1e-8);
    assert.ok(Math.abs(hits[1].amount - 555.2) < 1e-8);
    assert.equal(speed(state, enemy.ref), 0.5);
    assert.ok(!forHost(state, enemy.ref).some(effect => effect.definition === control.bind));
    state = skill.finish(state, skill.ref(host.ref.get(state).skill.activation));
    assert.equal(resolveSpeed(host.ref.get(state)), 100);
});

test("Frostleaf S2 bind and stage-three module cold may both proc on the same attack", () => {
    const host = setup({ skillIndex: 1, module: moduleX });
    const enemy = spawnEnemy(host.state, [4,1]);
    let state = skill.modify(enemy.state, host.ref, 50, false).state;
    state = step(state,[{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    state = hit(state);
    assert.ok(forHost(state,enemy.ref).some(effect => effect.definition === control.bind && effect.lifecycle === "ACTIVE"));
    assert.equal(resolveSpeed(enemy.ref.get(state)), 70);
});

test("Frostleaf's module stages preserve her elite talent and unlock cold separately from Arts damage", () => {
    const one = resolve({ ...base, module: { ...moduleX, level: 1 } },tables);
    assert.equal(one.artsScale,0.1);
    assert.equal(one.cold,null);
    assert.equal(resolve({ ...base, module:{...moduleX,level:2} },tables).cold.chance,0.15);
    assert.equal(resolve({ ...base, module:moduleX },tables).cold.chance,0.25);
    assert.throws(() => resolve({ ...base, elite: 0, level: 45, skillIndex: 1,skillLevel: 1 },tables),/locked/);
});
