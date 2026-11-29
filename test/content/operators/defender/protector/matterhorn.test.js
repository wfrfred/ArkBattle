// Contract: [Content](../../../../../docs/architecture/content.md), [Vitality](../../../../../docs/architecture/vitality.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { resolve } from "../../../../../dist/content/operators/defender/protector/matterhorn/parameters.js";
import { create } from "../../../../../dist/content/operators/defender/protector/matterhorn/unit.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { fixtureBattle, spawn } from "../../../../helpers/unit.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const tables = await loadTables();
const base = { elite: 2, level: 70, potential: 1, skillIndex: 0, skillLevel: 10, trust: 100, module: null };
const moduleY = { id: "uniequip_002_yak", level: 3 };
function setup(configuration = {}) {
    return spawn(fixtureBattle(), create(resolve({ ...base, ...configuration }, tables)), [0, 0], {
        occupancy: { tile: [0, 0], direction: "RIGHT" }, facing: { direction: "RIGHT" },
    });
}
function activate(state, host) {
    state = skill.modify(state, host, 40, false).state;
    return skill.activate(state, skill.ref(host.get(state).skill), null).state;
}

test("Matterhorn S1 rescales wounded HP, regenerates every tick and preserves the resulting ratio on expiry", () => {
    const { ref: host, state: initial } = setup();
    const full = 3235 + 385;
    let state = damage(initial, { source: null, target: host, parameters: parameters(full / 2, "TRUE") }).state;
    state = activate(state, host);
    assert.equal(host.get(state).vitality.health.hp, full / 2 * 1.7);
    for (let tick = 1; tick <= 30; tick++) state = vitality.advance({ ...state, tick }, host);
    assert.ok(Math.abs(host.get(state).vitality.health.hp - (full / 2 * 1.7 + 40)) < 1e-7);
    state = skill.advance({ ...state, tick: 900 }, host);
    assert.equal(vitality.resolveRecoverySpeed(state, host.get(state)), 0);
    assert.ok(Math.abs(host.get(state).vitality.health.hp - (full / 2 + 40 / 1.7)) < 1e-7);
});

test("Matterhorn S2 multiplies permanent talent resistance, module HP and defense, retaining fourth block on expiry", () => {
    const { state: initial, ref: host } = setup({ skillIndex: 1, module: moduleY });
    assert.equal(vitality.resolveResistance(initial, host.get(initial)), 25);
    let state = activate(initial, host);
    assert.equal(host.get(state).vitality.health.hp, (3235 + 385 + 380) * 1.5);
    assert.equal(vitality.resolveDefense(state, host.get(state)), (670 + 50) * 1.3);
    const hit = damage(state, { source: null, target: host, parameters: parameters(100, "ARTS") });
    assert.equal(hit.value.application.hpLoss, 50);
    state = skill.advance({ ...hit.state, tick: 900 }, host);
    assert.equal(vitality.resolveResistance(state, host.get(state)), 25);
    assert.equal(vitality.resolveDefense(state, host.get(state)), 720);
    const current = host.get(state);
    assert.equal(resolveCapacity(current.definition.blocker, current.blocker), 4);
});

test("Matterhorn's talent, module and second skill obey their separate unlocks", () => {
    const e0 = { ...base, elite: 0, level: 45, skillLevel: 4 };
    assert.equal(resolve(e0, tables).resistanceBonus, 0);
    assert.throws(() => resolve({ ...e0, skillIndex: 1 }, tables), /locked/);
    assert.equal(resolve({ ...base, elite: 1, level: 60, skillLevel: 7 }, tables).resistanceBonus, 7);
    assert.equal(resolve({ ...base, module: { ...moduleY, level: 1 } }, tables).resistanceBonus, 15);
    assert.equal(resolve({ ...base, module: { ...moduleY, level: 2 } }, tables).resistanceBonus, 18);
    assert.throws(() => resolve({ ...base, trust: 49, module: { ...moduleY, level: 2 } }, tables), /more trust/);
});
