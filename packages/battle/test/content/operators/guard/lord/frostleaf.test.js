// Contract: [Frostleaf](../../../../../../../docs/content/operators/guard/lord/frostleaf.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create, createCard } from "../../../../../dist/content/operators/guard/lord/frostleaf/unit.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { resolve } from "../../../../../dist/content/operators/guard/lord/frostleaf/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { advance as block } from "../../../../../dist/core/battle/blocking/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import * as control from "../../../../../dist/core/effects/abnormal/index.js";
import * as projectile from "../../../../../dist/core/projectile/index.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveBaseInterval, resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import * as attribute from "../../../../../dist/core/unit/attribute.js";
import { battle, player } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil } from "../../../../helpers/scenario.js";
import { attribute as stat } from "../../../../helpers/attribute.js";

const base = { elite: 2, level: 70, potential: 1, skillIndex: 0, skillLevel: 10, trust: 100, module: null };
const moduleX = { id: "uniequip_002_frostl", level: 3 };
function setup(config = {}, rngState = 7) {
    const state = battle([], { rngState });
    return placeOperator(state, create(resolve({ ...base, ...config }, tables)), [2, 1]);
}
function spawnEnemy(state, position, { blockable = false, layer = "GROUND" } = {}) {
    return target(state, position, {
        layer: { type: layer },
        action: { speed: stat(100, 20), interval: stat(30), engagementAttack: null, definitions: [] },
        locomotion: { halfBodyWidth: 0, speed: stat(1), steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } },
        ...(blockable ? { blockable: { volume: 1, restrictions: [] } } : {}),
    }, { locomotion: { mode: "WALK" } });
}
function hit(state) {
    return advanceUntil(state, current => current.events.some(e => e.type === "DAMAGE"), 100);
}
function speed(state, reference) {
    const target = reference.get(state);
    return attribute.resolve(target.definition.locomotion.speed, target.locomotion.speed, state, target);
}

test("Frostleaf's off-field base interval includes her elite-two talent exactly once", () => {
    const p = resolve(base, tables);
    const state = battle([], { initialCards: [{ definition: createCard(p), unitDefinition: create(p) }] });
    const [card] = cards.all(state, player(state)).map(cards.ref);
    assert.equal(cards.queryUnit(state, card, (_, unit) => resolveBaseInterval(unit)), 43.5);
});

test("Frostleaf S1 fires a full-power slowing projectile even at a blocked target", () => {
    const host = setup();
    const enemy = spawnEnemy(host.state, [2.5, 1], { blockable: true });
    let state = skill.modify(block(enemy.state), host.ref, 3, false).state;
    state = step(state, []);
    state = advanceUntil(state, current => projectile.all(current).some(p => p.definition.id === "projectile_frostl_s1"), 100);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 10000);
    state = hit(state);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 9010);
    assert.equal(speed(state, enemy.ref), 0.5);
});

test("Frostleaf S2 slows on hit even when its bind misses", () => {
    const host = setup({ skillIndex: 1 }, 1);
    const enemy = spawnEnemy(host.state, [4, 1]);
    let state = skill.modify(enemy.state, host.ref, 50, false).state;
    state = step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    state = hit(state);
    const hits = state.events.filter(e => e.type === "DAMAGE");
    assert.deepEqual(hits.map(e => e.damageType), ["PHYSICAL"]);
    assert.ok(Math.abs(hits[0].amount - 528) < 1e-8);
    assert.equal(speed(state, enemy.ref), 0.5);
    assert.ok(!forHost(state, enemy.ref).some(effect => effect.definition === control.bind));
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
