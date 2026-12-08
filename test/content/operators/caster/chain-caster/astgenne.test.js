// Contract: [Astgenne](../../../../../docs/content/operators/caster/chain-caster/astgenne.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/caster/chain-caster/astgenne/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/chain-caster/astgenne/unit.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { advanceTo, advanceUntil, chargeAndActivate, near, placeOperator, target } from "../../../../helpers/scenario.js";

const profile = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };

test("S1 creates two independent four-target chains, even before elite 2", () => {
    const parameters = resolve({ ...profile, elite: 0, level: 50, skillLevel: 4 }, tables);
    const source = placeOperator(battle(), create(parameters), [1, 1]);
    const first = target(source.state, [2, 1]);
    const second = target(first.state, [3.3, 1]);
    const third = target(second.state, [2.4, 1]);
    const fourth = target(third.state, [2.8, 1]);
    let state = skills.modify(fourth.state, source.ref, parameters.skill.cost, false).state;
    let hits = [];
    for (let n = 0; n < 60 && hits.length < 8; n++) {
        state = advanceTo(state, state.tick + 1);
        hits.push(...state.events.filter(e => e.type === "DAMAGE"));
    }

    assert.equal(hits.length, 8);
    for (const t of [first, second, third, fourth]) {
        assert.equal(hits.filter(e => e.targetUnitId === t.ref.id).length, 2);
    }
    const firstImpact = hits.filter(e => e.targetUnitId === first.ref.id).map(e => e.amount);
    assert.ok(firstImpact.some(amount => Math.abs(amount - parameters.attributes.attack * parameters.skill.scale) < 1e-7));
});

test("S2 switches the range and attack mode; a target only in the new range can launch a shot and range is restored", () => {
    const parameters = resolve({ ...profile, skillIndex: 1 }, tables);
    const source = placeOperator(battle(), create(parameters), [1, 1]);
    const outside = target(source.state, [4, 2]);
    const active = chargeAndActivate(outside.state, source.ref, parameters.skill.cost);
    let state = advanceUntil(active.state, s => projectiles.all(s).some(p => p.definition.id === "projectile_chr_halo_s2"), 50);
    near(resolveAttack(state, source.ref.get(state)), parameters.attributes.attack * (1 + parameters.skill.attack));
    assert.ok(source.ref.get(state).action.actions.get("astgenne/s2").execution);
    state = skills.finish(state, active.value);
    assert.equal(projectiles.all(state).some(p => p.definition.id === "projectile_chr_halo_s2"), false);
    assert.equal(source.ref.get(state).action.actions.get("astgenne/s2").execution, null);
    assert.deepEqual(source.ref.get(state).range.tiles, parameters.range);
    assert.ok(outside.ref.get(state).vitality.health.hp < 10000);
    near(resolveAttack(state, source.ref.get(state)), parameters.attributes.attack);
});

test("the deployment timer adds capped attack-speed stacks and resets on redeployment", () => {
    const parameters = resolve({ ...profile, module: { id: "uniequip_002_halo", level: 3 } }, tables);
    const definition = create(parameters);
    const source = placeOperator(battle(), definition, [1, 1]);
    const { interval, maxStacks, speed } = parameters.talent;
    let state = advanceTo(source.state, interval - 1);
    assert.equal(actions.resolveSpeed(source.ref.get(state)), parameters.attributes.attackSpeed);
    state = advanceTo(state, interval);
    assert.equal(actions.resolveSpeed(source.ref.get(state)), parameters.attributes.attackSpeed + speed);
    state = advanceTo(state, (maxStacks + 1) * interval);
    assert.equal(actions.resolveSpeed(source.ref.get(state)), parameters.attributes.attackSpeed + speed * maxStacks);
    state = remove(state, source.ref, { reason: "RETREAT" });
    const redeployed = placeOperator(state, definition, [1, 1]);
    assert.equal(actions.resolveSpeed(redeployed.ref.get(redeployed.state)), parameters.attributes.attackSpeed);
});
