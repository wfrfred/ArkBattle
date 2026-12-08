// Contract: [Istina](../../../../../docs/content/operators/supporter/decel-binder/istina.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceUntil, chargeAndActivate, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { create } from "../../../../../dist/content/operators/supporter/decel-binder/istina/unit.js";
import { resolve } from "../../../../../dist/content/operators/supporter/decel-binder/istina/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";

const baseline = { elite: 2, level: 80, potential: 5, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const hp = (state, ref) => ref.get(state).vitality.health.hp;

test("Scholar's upgraded attack speed adds to her persistent talent only during skill activation", () => {
    const p = resolve({ ...baseline, module: { id: "uniequip_002_glassb", level: 3 } }, tables);
    const host = placeOperator(battle(), create(p), [2, 1]);
    near(resolveDefense(host.state, host.ref.get(host.state)), p.attributes.defense * 0.65);
    assert.equal(actions.resolveSpeed(host.ref.get(host.state)), 129);

    const active = chargeAndActivate(host.state, host.ref, 100);
    assert.equal(actions.resolveSpeed(host.ref.get(active.state)), 139);

    const state = skills.finish(active.state, active.value);
    assert.equal(actions.resolveSpeed(host.ref.get(state)), 129);
    near(resolveDefense(state, host.ref.get(state)), p.attributes.defense * 0.65);
});

test("Literary Storm interrupts the former attack and hits at most three targets in its expanded range", () => {
    const p = resolve({ ...baseline, skillIndex: 1 }, tables);
    const host = placeOperator(battle(), create(p), [2, 1]);
    const first = target(host.state, [3, 1]);
    const air = target(first.state, [3, 0], { layer: { type: "AIR" } });
    const fringe = target(air.state, [0, 1]);
    const fourth = target(fringe.state, [4, 1]);
    const attacking = step(fourth.state, []);
    const normal = host.ref.get(attacking).action.actions.get("normal-attack").execution.ref;

    const active = chargeAndActivate(attacking, host.ref, 100);
    assert.equal(normal.get(active.state), undefined);
    const enemies = [first.ref, air.ref, fringe.ref];
    const attack = resolveAttack(active.state, host.ref.get(active.state));
    let state = advanceUntil(active.state, current => enemies.every(ref => hp(current, ref) < 10000), 40);
    for (const ref of enemies) {
        near(hp(state, ref), 10000 - attack);
    }
    assert.equal(hp(state, fourth.ref), 10000);

    state = skills.finish(state, active.value);
    assert.deepEqual(host.ref.get(state).range.tiles, p.range);
});
