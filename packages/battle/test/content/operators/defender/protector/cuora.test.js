// Contract: [Cuora](../../../../../../../docs/content/operators/defender/protector/cuora.md), [Vitality](../../../../../../../docs/architecture/vitality.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/defender/protector/cuora/parameters.js";
import { create } from "../../../../../dist/content/operators/defender/protector/cuora/unit.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { healFree } from "../../../../../dist/core/effects/protection/index.js";
import { spawn } from "../../../../helpers/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";
import { target, near, advanceTo, chargeAndActivate } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { effectInitial } from "../../../../helpers/effect.js";

const base = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10, module: null };
function setup(overrides = {}) {
    const config = resolve({ ...base, ...overrides }, tables);
    const actor = spawn(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), create(config), [0.5, 0.5], {
        occupancy: { tile: [0, 0], direction: "RIGHT" }, facing: { direction: "RIGHT" },
    });
    const enemy = target(actor.state, [0.9, 0.5], { blockable: { volume: 1, restrictions: [] } });
    return { host: actor.ref, enemy: enemy.ref, state: enemy.state, config };
}
function activate(state, host) {
    return chargeAndActivate(state, host, 100).state;
}

test("Cuora S2 stops attack, adds a block, regenerates max HP despite healFree and releases excess on expiry", () => {
    const { state: initial, host, enemy, config } = setup();
    let state = blocking.acquire(initial, host, enemy);
    const attack = actions.ref(host.get(state).action.actions.get("normal-attack"));
    const started = actions.start(state, attack);
    state = activate(started.state, host);
    assert.equal(started.value.get(state), undefined);
    assert.equal(actions.start(state, attack).value, null);
    const current = host.get(state);
    assert.equal(resolveCapacity(current.definition.blocker, current.blocker), 4);
    for (let index = 0; index < 3; index++) {
        const spawned = target(state, [0.9, 0.5], { blockable: { volume: 1, restrictions: [] } });
        state = blocking.acquire(spawned.state, host, spawned.ref);
    }
    assert.equal(blocking.blocked(state, host).length, 4);
    const full = current.vitality.health.hp;
    state = damage(state, { attackHit: null, source: null, target: host, parameters: parameters(full / 2, "TRUE") }).state;
    state = effects.install(state, host, healFree, effectInitial).state;
    state = advanceTo(state, 30);
    near(host.get(state).vitality.health.hp, full * 0.53);
    assert.ok(!state.events.some(event => event.type === "HEAL"));
    state = advanceTo(state, config.skill.durationTicks + 1);
    assert.equal(resolveCapacity(host.get(state).definition.blocker, host.get(state).blocker), 3);
    assert.equal(blocking.blocked(state, host).length, 3);
    near(vitality.resolveRecoverySpeed(state, host.get(state)), 0);
    assert.ok(host.get(state).action.actions.get("normal-attack").execution);
});
