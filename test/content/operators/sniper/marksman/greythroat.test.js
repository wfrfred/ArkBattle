import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { create } from "../../../../../dist/content/operators/sniper/marksman/greythroat/unit.js";
import { resolve } from "../../../../../dist/content/operators/sniper/marksman/greythroat/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { stun } from "../../../../../dist/core/effects/control.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { battle } from "../../../../helpers/battle.js";
import { spawn } from "../../../../helpers/unit.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const tables = await loadTables();
const base = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleY = { id: "uniequip_002_swllow", level: 3 };
function setup(config = {}, rngState = 1) {
    const parameters = resolve({ ...base, ...config }, tables);
    return { ...spawn(battle([], { rngState }), create(parameters), [2, 1], { occupancy: { tile: [2, 1], direction: "RIGHT" }, facing: { direction: "RIGHT" } }), parameters };
}
function enemy(state, position, layer = "GROUND", taunt = 0) {
    return spawn(state, {
        id: "enemy", hooks: Hooks.empty(),
        classification: { type: "ENEMY", side: "ENEMY", rank: "NORMAL", filterTags: [] },
        targetable: { category: "DEFAULT", taunt: attribute(taunt, -2, 2), restrictions: [] },
        layer: { type: layer }, hitbox: { shape: { type: "CIRCLE", offset: [0,0], radius: 0.1 } },
        vitality: vitality(10000),
    }, position);
}
function hits(state, count) {
    const events = [];
    const releases = [];
    for (let i = 0; i < 150 && events.length < count; i++) {
        state = step(state, []);
        events.push(...state.events.filter(e => e.type === "DAMAGE"));
        releases.push(...state.events.filter(e => e.type === "ACTION_RELEASED"));
    }
    assert.equal(events.length, count);
    return { state, events, releases };
}

test("Greythroat growth validates skill and module unlocks and resolves the MAR-Y talent", () => {
    const p = resolve({ ...base, module: moduleY }, tables);
    assert.equal(p.talent.chance, 0.21);
    assert.equal(p.groundSpeed, 8);
    assert.equal(p.skill.sp.capacity, 12);
    assert.throws(() => resolve({ ...base, elite: 0, level: 45, skillIndex: 1, skillLevel: 4 }, tables));
    assert.throws(() => resolve({ ...base, level: 49, module: moduleY }, tables));
});
test("Greythroat prefers air and gains conditional MAR-Y speed", () => {
    const host = setup({ module: moduleY });
    const ground = enemy(host.state, [3,1], "GROUND", 2);
    const flying = enemy(ground.state, [4,1], "AIR");
    const result = hits(flying.state, 1);
    assert.equal(result.events[0].targetUnitId, flying.ref.id);
    assert.equal(resolveSpeed(host.ref.get(result.state)), 114);
});
test("Greythroat S1 releases two independent critical rolls at distinct times", () => {
    const host = setup({}, 1);
    const target = enemy(host.state, [4,1]);
    const fueled = modify(target.state, host.ref, 12, false).state;
    const { events, state } = hits(fueled, 2);
    assert.equal(events[0].targetUnitId, target.ref.id);
    assert.equal(events[1].targetUnitId, target.ref.id);
    assert.ok(events[0].tick < events[1].tick);
    const damage = host.parameters.attributes.attack * 1.4;
    assert.ok(Math.abs(events[0].amount - damage) < 1e-6);
    assert.ok(Math.abs(events[1].amount - damage * 1.5) < 1e-6);
    assert.equal(host.ref.get(state).skill.sp.value, 8);
});
test("Greythroat S2 commits a three-shot attack without multiple ACTION SP recovery", () => {
    const host = setup({ skillIndex: 1 });
    const target = enemy(host.state, [4,1]);
    const fueled = modify(target.state, host.ref, 30, false).state;
    const activated = step(fueled, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    const { events, state, releases } = hits(activated, 3);
    assert.equal(releases.length, 1);
    assert.equal(releases[0].sourceUnitId, host.ref.id);
    assert.ok(events[0].tick < events[1].tick && events[1].tick < events[2].tick);
    assert.equal(host.ref.get(state).skill.sp.value, 0);
});

test("Greythroat's interrupted S1 attack loses the second shot but its first projectile still hits", () => {
    const host = setup({}, 1);
    const target = enemy(host.state, [4,1]);
    let state = modify(target.state, host.ref, 12, false).state;
    for (let i = 0; i < 80 && !projectiles.all(state).some(p => p.definition.id === "projectile_swllow"); i++) {
        state = step(state, []);
    }
    assert.equal(projectiles.all(state).filter(p => p.definition.id === "projectile_swllow").toArray().length, 1);
    assert.notEqual(host.ref.get(state).skill.activation, null);
    state = install(state, host.ref, stun, { source: null, scopes: [], enabled: true, expiration: { type: "DEADLINE", tick: state.tick + 60 } }).state;
    assert.equal(host.ref.get(state).skill.activation, null);
    assert.equal(host.ref.get(state).action.actions.get("normal-attack").execution, null);
    const damage = [];
    for (let i = 0; i < 30; i++) {
        state = step(state, []);
        damage.push(...state.events.filter(e => e.type === "DAMAGE"));
    }
    assert.equal(damage.length, 1);
    assert.equal(damage[0].targetUnitId, target.ref.id);
});
