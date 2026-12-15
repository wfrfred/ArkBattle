// Contract: [Irene](../../../../../../../docs/content/operators/guard/swordmaster/irene.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "../../../../../dist/core/battle/index.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { groundBound, isLevitated } from "../../../../../dist/core/effects/abnormal/index.js";
import { forUnit, hasExecution, resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove, setPosition, update } from "../../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, target } from "../../../../helpers/scenario.js";
import { accuracy, movable, observe, setupIrene } from "./scenario.js";

test("one or more sea monsters double the Y sword bonus only while present", () => {
    const { state, ref, p } = setupIrene(0, { id: "uniequip_002_irene", level: 3 });
    const sea = { tags: { groups: [], filters: ["seamonster"] } };
    const first = target(state, [7, 1], { ...sea, layer: { type: "AIR" } });
    const second = target(first.state, [6, 1], sea);
    const both = step(second.state, []);
    const one = step(remove(both, second.ref, { reason: "EXIT" }), []);
    for (const current of [both, one]) {
        near(resolveAttack(current, ref.get(current)), p.attributes.attack * 1.1);
        assert.equal(resolveSpeed(ref.get(current)), p.attributes.attackSpeed + 36);
    }
    const gone = step(remove(one, first.ref, { reason: "EXIT" }), []);
    near(resolveAttack(gone, ref.get(gone)), p.attributes.attack * 1.05);
    assert.equal(resolveSpeed(ref.get(gone)), p.attributes.attackSpeed + 18);
});

test("S1 lifts a heavy target before either formula, then lets the original half-duration expire", () => {
    const { state, ref, p } = setupIrene(0, null, 1);
    const victim = movable(state, [2, 1], 4, { vitality: vitality(10000, { defense: attribute(500) }) });
    const round = observe(skills.modify(victim.state, ref, 3, false).state, 20);
    assert.deepEqual(round.hits.map(hit => hit.amount), Array(2).fill(p.attributes.attack * 2 - 250));
    assert.ok(isLevitated(round.state, victim.ref));
    assert.equal(isLevitated(advanceTo(round.state, 27), victim.ref), false);
});

test("S1 does not replace its defeated target or refund the attack", () => {
    const { state, ref } = setupIrene(0);
    const first = movable(state, [2, 1], 1, { vitality: vitality(1) });
    const other = target(first.state, [2, 1]);
    const result = observe(skills.modify(other.state, ref, 3, false).state, 25);
    assert.deepEqual(result.hits.map(hit => hit.targetUnitId), [first.ref.id]);
    assert.equal(ref.get(result.state).skill.sp.value, 0);
});

test("S1 kills under ground binding still count as levitated for X even after the layer changes", () => {
    const { state, ref } = setupIrene(0, { id: "uniequip_003_irene", level: 2 });
    const victim = movable(state, [2, 1], 2, { vitality: vitality(2000) });
    const first = advanceUntil(skills.modify(victim.state, ref, 3, false).state,
        s => isLevitated(s, victim.ref), 15);
    const grounded = install(first, victim.ref, groundBound, {
        source: null, scopes: [], expiration: { type: "INFINITE" },
        enabled: true, durable: false, resistable: false,
    }).state;
    assert.equal(isLevitated(grounded, victim.ref), false);
    const end = advanceTo(grounded, 38);
    assert.equal(victim.ref.get(end), undefined);
    assert.equal(ref.get(end).skill.sp.value, 3);
});

test("S2 locks before release and still damages an overweight target without levitating it", () => {
    const { state, ref, p } = setupIrene(1, null, 1);
    const heavy = movable(state, [3, 1], 4, { vitality: vitality(10000, { defense: attribute(500) }) });
    const cast = chargeAndRequest(heavy.state, ref, 2);
    const late = target(update(cast, heavy.ref, setPosition([6, 1])), [3, 1]);
    const result = observe(late.state, 15);
    assert.deepEqual(result.hits.map(hit => hit.targetUnitId), [heavy.ref.id]);
    near(result.hits[0].amount, p.attributes.attack * 4 - 500);
    assert.equal(isLevitated(result.state, heavy.ref), false);
});

test("S2 cancels both pending strikes but keeps the original attack cooldown", () => {
    const { state, ref, p } = setupIrene(1);
    const sea = target(state, [7, 1], { tags: { groups: [], filters: ["seamonster"] } });
    const heavy = movable(sea.state, [2, 1], 4);
    const started = step(heavy.state, []);
    const [swing] = forUnit(started, ref);
    assert.ok(swing);
    const cast = chargeAndRequest(started, ref, 2);
    assert.equal(swing.get(cast), undefined);

    const loseSpeed = battle => remove(battle, sea.ref, { reason: "EXIT" });
    const next = advanceUntil(loseSpeed(started), s => forUnit(s, ref).some(action => action !== swing), 40);
    const before = observe(loseSpeed(cast), next.tick - 1 - cast.tick);
    assert.deepEqual(before.hits.map(hit => hit.amount), [p.attributes.attack * 4]);
    assert.equal(ref.get(before.state).skill.activation, null);
    assert.equal(hasExecution(before.state, ref, null), false);
    assert.ok(hasExecution(step(before.state, []), ref, null));
});

test("X3 remembers multiple airborne kills once and credits SP three ticks after the cast ends", () => {
    const { state, ref } = setupIrene(1, { id: "uniequip_003_irene", level: 3 });
    const first = movable(state, [2, 1], 1, { vitality: vitality(1) });
    const next = movable(first.state, [3, 1], 3, { vitality: vitality(1) });
    const cast = chargeAndRequest(next.state, ref, 2);
    const end = advanceUntil(cast, s => ref.get(s).skill.activation === null, 40);
    assert.equal(ref.get(advanceTo(end, end.tick + 2)).skill.sp.value, 0);
    assert.equal(ref.get(advanceTo(end, end.tick + 3)).skill.sp.value, 6);
});

test("S3 opens on air alone, then reselects a new center and splashes past its cast range", () => {
    const { state, ref } = setupIrene(2);
    const first = target(state, [1, 2], { layer: { type: "AIR" }, vitality: vitality(1) });
    const start = observe(chargeAndRequest(first.state, ref, 8), 12);
    assert.deepEqual(start.hits.map(hit => hit.targetUnitId), [first.ref.id]);
    assert.ok(start.hits[0].tick >= 8);
    const center = target(start.state, [3, 1], { vitality: vitality(50000) });
    const outside = target(center.state, [4, 1], { layer: { type: "AIR" }, vitality: vitality(50000) });
    const rest = observe(outside.state, 90);
    for (const victim of [center, outside]) {
        assert.equal(rest.hits.filter(hit => hit.targetUnitId === victim.ref.id).length, 11);
    }
});

test("ISW-α contributes its panel but no roguelike deployment bonus or area in ordinary combat", () => {
    const { state, ref, p } = setupIrene(2, { id: "uniequip_004_irene", level: 3 });
    const base = setupIrene(2).p;
    assert.equal(p.attributes.attack, base.attributes.attack + 65);
    assert.equal(ref.get(state).skill.sp.value, 16);
    const heavy = movable(state, [2, 1], 4, { vitality: vitality(50000) });
    const cast = chargeAndRequest(accuracy(heavy.state, ref, 0), ref, 8);
    const first = observe(cast, 6);
    assert.equal(first.hits[0].amount, 0);
    assert.ok(isLevitated(first.state, heavy.ref));
    const shot = observe(accuracy(first.state, ref, 1), 5);
    near(shot.hits[0].amount, p.attributes.attack * 2.5);
    const later = observe(accuracy(shot.state, ref, 0), 55);
    assert.ok(later.hits.every(hit => hit.amount > 0));
    assert.equal(isLevitated(later.state, heavy.ref), false);
});
