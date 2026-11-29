// Contract: [Content](../../../../../docs/architecture/content.md), [Vitality](../../../../../docs/architecture/vitality.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { resolve } from "../../../../../dist/content/operators/defender/protector/cuora/parameters.js";
import { create } from "../../../../../dist/content/operators/defender/protector/cuora/unit.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { setTiles } from "../../../../../dist/core/unit/capability/range/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { healFree } from "../../../../../dist/core/effects/protection.js";
import { fixtureBattle, spawn } from "../../../../helpers/unit.js";
import { unit } from "../../../../helpers/action-fixture.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { effectInitial } from "../../../../helpers/effect.js";

const tables = await loadTables();
const moduleX = { id: "uniequip_002_snakek", level: 3 };
const base = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10, module: moduleX };
function setup(overrides = {}) {
    const config = resolve({ ...base, ...overrides }, tables);
    const actor = spawn(fixtureBattle(), create(config), [0.5, 0.5], {
        occupancy: { tile: [0, 0], direction: "RIGHT" }, facing: { direction: "RIGHT" },
    });
    const enemy = spawn(actor.state, unit(1, { hp: 10000, blockable: { volume: 1, restrictions: [] } }).definition, [0.9, 0.5]);
    return { host: actor.ref, enemy: enemy.ref, state: enemy.state, config };
}
function activate(state, host) {
    state = skills.modify(state, host, 100, false).state;
    return skills.activate(state, skills.ref(host.get(state).skill), null).state;
}
function near(actual, expected) {
    assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} should equal ${expected}`);
}

test("Cuora resolves elite, skill and X module progressions", () => {
    const build = overrides => resolve({ ...base, ...overrides }, tables);
    assert.equal(build({ elite: 0, level: 45, skillLevel: 4, skillIndex: 0, module: null }).defenseSpecialization, 0);
    assert.throws(() => build({ elite: 0, level: 45, skillLevel: 4, module: null }), /locked/);
    assert.equal(build({ elite: 1, level: 60, skillLevel: 7, module: null }).defenseSpecialization, 0.06);
    assert.equal(build({ module: null }).defenseSpecialization, 0.12);
    for (const [level, bonus] of [[1, 0.12], [2, 0.15], [3, 0.18]]) {
        const config = build({ module: { ...moduleX, level } });
        assert.equal(config.defenseSpecialization, bonus);
        assert.equal(config.blockedDefense, 0.2);
    }
    assert.throws(() => build({ module: { ...moduleX, level: 3 }, trust: 99 }), /trust/);
});

test("Cuora S1 and X module contribute additive defense multipliers and preserve attack", () => {
    const { state: initial, host, enemy, config } = setup({ skillIndex: 0 });
    const base = config.attributes.defense;
    near(vitality.resolveDefense(initial, host.get(initial)), base * 1.18);
    let state = blocking.acquire(initial, host, enemy);
    const started = actions.start(state, actions.ref(host.get(state).action.actions.get("normal-attack")));
    state = activate(started.state, host);
    assert.equal(started.value.get(state)?.lifecycle, "ACTIVE");
    near(vitality.resolveDefense(state, host.get(state)), base * 2.18);
    state = blocking.release(state, blocking.relations(state));
    near(vitality.resolveDefense(state, host.get(state)), base * 1.98);
    state = skills.advance({ ...state, tick: config.skill.durationTicks }, host);
    near(vitality.resolveDefense(state, host.get(state)), base * 1.18);
});

test("Cuora S2 stops attack, adds a block, regenerates max HP despite healFree and releases excess on expiry", () => {
    const { state: initial, host, enemy, config } = setup();
    let state = blocking.acquire(initial, host, enemy);
    const footprint = [[4, 0]];
    state = update(state, host, setTiles(footprint));
    const base = config.attributes.defense;
    const attack = actions.ref(host.get(state).action.actions.get("normal-attack"));
    const started = actions.start(state, attack);
    state = activate(started.state, host);
    assert.equal(started.value.get(state), undefined);
    assert.equal(actions.start(state, attack).value, null);
    const current = host.get(state);
    assert.deepEqual(current.range.tiles, footprint);
    assert.equal(resolveCapacity(current.definition.blocker, current.blocker), 4);
    near(vitality.resolveDefense(state, current), base * 2.68);
    for (let index = 0; index < 3; index++) {
        const spawned = spawn(state, unit(1, { hp: 10000, blockable: { volume: 1, restrictions: [] } }).definition, [0.9, 0.5]);
        state = blocking.acquire(spawned.state, host, spawned.ref);
    }
    assert.equal(blocking.blocked(state, host).length, 4);
    const full = current.vitality.health.hp;
    state = damage(state, { source: null, target: host, parameters: parameters(full / 2, "TRUE") }).state;
    state = effects.install(state, host, healFree, effectInitial).state;
    for (let tick = 1; tick <= 30; tick++) state = vitality.advance({ ...state, tick }, host);
    near(host.get(state).vitality.health.hp, full * 0.53);
    assert.ok(!state.events.some(event => event.type === "HEAL"));
    state = skills.advance({ ...state, tick: config.skill.durationTicks }, host);
    assert.deepEqual(host.get(state).range.tiles, footprint);
    assert.equal(resolveCapacity(host.get(state).definition.blocker, host.get(state).blocker), 3);
    assert.equal(blocking.blocked(state, host).length, 3);
    near(vitality.resolveRecoverySpeed(state, host.get(state)), 0);
    near(vitality.resolveDefense(state, host.get(state)), base * 1.38);
    assert.notEqual(actions.start(state, attack).value, null);
});
