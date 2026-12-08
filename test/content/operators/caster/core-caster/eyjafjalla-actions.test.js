// Contract: [Eyjafjalla](../../../../../docs/research/cases/40-eyjafjalla.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { spawn } from "../../../../helpers/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { vitality, attribute } from "../../../../helpers/attribute.js";
import { tables } from "../../../../helpers/operator.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as units from "../../../../../dist/core/unit/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack, setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { create } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/unit.js";
import { resolve } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/parameters.js";

const profile = { elite: 2, level: 90, potential: 1, trust: 100, module: null, skillIndex: 0, skillLevel: 10 };


function caster(configuration, rngState = 7) {
    return spawn(battle([], { rngState }), create(resolve({ ...profile, ...configuration }, tables)), [2, 1], {
        occupancy: { tile: [2, 1], direction: "RIGHT" }, facing: { direction: "RIGHT" },
    });
}

function enemy(state, position, layer = "GROUND") {
    return spawn(state, {
        id: "target", hooks: Hooks.empty(), targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(0), restrictions: [] },
        side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
        layer: { type: layer }, vitality: vitality(10000, { resistance: attribute(60, 0, 100) }),
    }, position);
}

function until(state, test, budget) {
    for (let i = 0; i < budget; i++) {
        if (test(state)) return state;
        state = step(state, []);
    }
    assert.ok(test(state), "expected battle outcome before the tick budget");
    return state;
}

test("Eyjafjalla launches at the aerial target on frame 20 and a bolt already in flight outlives withdrawal", () => {
    const source = caster({ module: { id: "uniequip_002_amgoat", level: 1 } });
    const target = enemy(source.state, [5.08, 1], "AIR");
    const state = until(target.state, current => projectiles.all(current).some(() => true), 30);
    const launched = [...projectiles.all(state)][0];
    const ordinary = source.ref.get(state).action.actions.get("normal-attack");
    assert.equal(launched.state.launchedAtTick - ordinary.execution.startedAtTick, 20);
    const withdrawn = units.remove(state, source.ref, { reason: "RETREAT" });
    let held = projectiles.setMoveContribution(withdrawn, launched.ref, { id: "hold", group: null, value: 0 });
    for (let tick = 0; tick < 301; tick++) held = step(held, []);
    assert.ok(launched.ref.get(held));
    assert.equal(target.ref.get(held).vitality.health.hp, 10000);
    const dispelled = projectiles.remove(held, launched.ref, "ELIMINATED");
    assert.equal(target.ref.get(dispelled).vitality.health.hp, 10000);
    const attack = resolveAttack(state, source.ref.get(state));
    const hit = current => target.ref.get(current).vitality.health.hp < 10000;
    const withSource = until(state, hit, 15);
    const boosted = units.update(state, source.ref, setAttackContribution({
        id: "mid-flight-attack-bonus", group: null, value: [modifier({ multiplier: 1 })],
    }));
    const boostedAttack = resolveAttack(boosted, source.ref.get(boosted));
    assert.ok(boostedAttack > attack);
    const withBoost = until(boosted, hit, 15);
    const withoutSource = until(withdrawn, hit, 15);
    // Nine steps at 10 tiles/s leave 0.08 tiles, inside the 0.1 arrival tolerance.
    assert.equal(withSource.tick - state.tick, 9);
    const damage = current => 10000 - target.ref.get(current).vitality.health.hp;
    assert.ok(Math.abs(damage(withSource) - attack * 0.5) < 1e-8);
    assert.ok(Math.abs(damage(withoutSource) - attack * 0.4) < 1e-8);
    assert.ok(Math.abs(damage(withBoost) - boostedAttack * 0.5) < 1e-8);
});

test("Volcano interrupts the normal attack, includes rear targets, caps distinct victims and restores the normal mode", () => {
    const source = caster({ skillIndex: 2 }, 3);
    const config = resolve({ ...profile, skillIndex: 2 }, tables);
    assert.deepEqual(source.ref.get(source.state).range.tiles, config.range);
    const front = enemy(source.state, [4, 1]);
    let state = until(front.state, current => source.ref.get(current).action.actions.get("normal-attack").execution !== null, 3);
    const victims = [front.ref];
    for (let i = 0; i < 7; i++) {
        const target = enemy(state, [1, 1], i % 2 === 0 ? "AIR" : "GROUND");
        state = target.state;
        victims.push(target.ref);
    }
    state = skills.modify(state, source.ref, 80, true).state;
    const active = skills.activate(state, source.ref.get(state).skill.ref, null);
    assert.ok(active.value);
    state = active.state;
    assert.deepEqual(source.ref.get(state).range.tiles, config.skill.range);
    assert.equal(source.ref.get(state).action.actions.get("normal-attack").execution, null);
    assert.equal(actions.resolveBaseInterval(source.ref.get(state)), 15);
    state = until(state, current => source.ref.get(current).action.actions.get("eyjafjalla/volcano").execution !== null, 3);
    const started = source.ref.get(state).action.actions.get("eyjafjalla/volcano").execution;
    assert.equal(started.state.round.targets[0], front.ref);
    state = until(state, current => projectiles.all(current).some(() => true), 30);
    const volley = [...projectiles.all(state)];
    assert.equal(volley.length, 6);
    // Seed 3 selects victim 0 as the trigger. The second draw [1,2,5,3,4,7] misses it.
    assert.deepEqual(volley.map(bolt => victims.indexOf(bolt.state.target)), [1, 2, 5, 3, 4, 0]);
    assert.equal(state.execution.rngState, 2335519092);
    assert.equal(volley[0].state.launchedAtTick - started.startedAtTick, 15);
    assert.ok(volley.every(bolt => bolt.definition.id === "projectile_amgoat_s3"));
    assert.ok(volley.some(bolt => bolt.state.target !== front.ref));
    state = until(state, current => victims.filter(target => target.get(current).vitality.health.hp < 10000).length === 6, 16);
    const damage = 10000 - front.ref.get(state).vitality.health.hp;
    assert.ok(Math.abs(damage - 717.36) < 1e-8);
    state = skills.finish(state, active.value);
    assert.deepEqual(source.ref.get(state).range.tiles, config.range);
    assert.equal(actions.resolveBaseInterval(source.ref.get(state)), 48);
    assert.equal(source.ref.get(state).action.actions.get("eyjafjalla/volcano").execution, null);
    state = until(state, current => projectiles.all(current).some(bolt => bolt.definition.id === "projectile_amgoat"), 26);
    assert.equal([...projectiles.all(state)].find(bolt => bolt.definition.id === "projectile_amgoat").state.target, front.ref);
});

test("Volcano can begin without a target and its 15-second expiry cancels a pending rear attack", () => {
    const source = caster({ skillIndex: 2 });
    let state = skills.modify(source.state, source.ref, 80, true).state;
    state = step(state, [{ type: "SKILL", ref: source.ref, operation: "ACTIVATE" }]);
    assert.ok(source.ref.get(state).skill.activation);
    state = until(state, current => current.tick === 449, 450);
    const rear = enemy(state, [1, 1]);
    state = step(rear.state, []);
    assert.ok(source.ref.get(state).action.actions.get("eyjafjalla/volcano").execution);
    state = step(state, []);
    assert.equal(source.ref.get(state).skill.activation, null);
    assert.equal(source.ref.get(state).action.actions.get("eyjafjalla/volcano").execution, null);
    const front = enemy(state, [4, 1]);
    state = until(front.state, current => front.ref.get(current).vitality.health.hp < 10000, 35);
    assert.equal(rear.ref.get(state).vitality.health.hp, 10000);
});
