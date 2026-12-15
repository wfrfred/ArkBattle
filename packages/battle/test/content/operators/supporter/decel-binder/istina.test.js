// Contract: [Istina](../../../../../../../docs/content/operators/supporter/decel-binder/istina.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceUntil, chargeAndActivate, deployOperator, near, placeOperator, target } from "../../../../helpers/scenario.js";
import * as istina from "../../../../../dist/content/operators/supporter/decel-binder/istina/unit.js";
import { resolve } from "../../../../../dist/content/operators/supporter/decel-binder/istina/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { queryUnit } from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveRange } from "../../../../../dist/core/unit/capability/range/index.js";
import { inRange } from "../../../../../dist/core/battle/targeting/index.js";

const baseline = { elite: 2, level: 80, potential: 5, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const hp = (state, ref) => ref.get(state).vitality.health.hp;

test("Scholar's upgraded attack speed adds to her persistent talent only during skill activation", () => {
    const p = resolve({ ...baseline, module: { id: "uniequip_002_glassb", level: 3 } }, tables);
    const host = deployOperator(istina, p, [2, 1]);
    const sampled = queryUnit(host.initial, host.card, (state, unit) => ({
        defense: resolveDefense(state, unit), speed: actions.resolveSpeed(unit),
    }));
    near(sampled.defense, p.attributes.defense * 0.65);
    assert.equal(sampled.speed, 129);
    assert.equal(actions.resolveSpeed(host.ref.get(host.state)), 129);

    const active = chargeAndActivate(host.state, host.ref, 100);
    assert.equal(actions.resolveSpeed(host.ref.get(active.state)), 139);

    const state = skills.finish(active.state, active.value);
    assert.equal(actions.resolveSpeed(host.ref.get(state)), 129);
});

test("Literary Storm interrupts the former attack and hits at most three targets in its expanded range", () => {
    const p = resolve({ ...baseline, skillIndex: 1 }, tables);
    const host = placeOperator(battle(), istina.create(p), [2, 1]);
    const first = target(host.state, [3, 1]);
    const air = target(first.state, [3, 0], { layer: { type: "AIR" } });
    const fringe = target(air.state, [0, 1]);
    const fourth = target(fringe.state, [4, 1]);
    const attacking = step(fourth.state, []);
    const normal = host.ref.get(attacking).action.actions.get("normal-attack").execution.ref;

    const active = chargeAndActivate(attacking, host.ref, 100);
    assert.equal(normal.get(active.state), undefined);
    const enemies = [first.ref, air.ref, fringe.ref];
    let state = advanceUntil(active.state, current => enemies.every(ref => hp(current, ref) < 10000), 40);
    assert.equal(hp(state, fourth.ref), 10000);

    state = skills.finish(state, active.value);
    const unit = host.ref.get(state);
    assert.equal(inRange(unit.position, resolveRange(unit))(fringe.ref.get(state)), false);
});
