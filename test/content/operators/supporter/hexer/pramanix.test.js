// Contract: [初雪](../../../../../docs/content/operators/supporter/hexer/pramanix.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/supporter/hexer/pramanix/parameters.js";
import { create } from "../../../../../dist/content/operators/supporter/hexer/pramanix/unit.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { coldForEnemy } from "../../../../../dist/core/effects/abnormal/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import { finish } from "../../../../../dist/core/unit/capability/skill/index.js";
import { appear, disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { attribute, vitality as health } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, advanceUntil, chargeAndActivate, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters as hit } from "../../../../helpers/vitality.js";

const profile = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10, module: null };
const hp = (state, ref) => ref.get(state).vitality.health.hp;

test("T1 maintains contact while independently following the target's current blood line", () => {
    const p = resolve(profile, tables);
    const source = placeOperator(battle(), create(p), [2, 1]);
    const enemy = target(source.state, [3, 1]);
    let state = damage(enemy.state, { attackHit: null, source: null, target: enemy.ref, parameters: hit(6500, "TRUE") }).state;
    state = advanceTo(state, state.tick + 3);
    const before = hp(state, enemy.ref);
    state = damage(state, { attackHit: null, source: null, target: enemy.ref, parameters: hit(100, "TRUE") }).state;
    near(before - hp(state, enemy.ref), 100 * (1 + p.talent.ratio));
    state = vitality.increaseHp(state, enemy.ref, 2000).state;
    state = advanceTo(state, state.tick + 2);
    const healed = hp(state, enemy.ref);
    state = damage(state, { attackHit: null, source: null, target: enemy.ref, parameters: hit(100, "TRUE") }).state;
    near(healed - hp(state, enemy.ref), 100);

    state = damage(state, { attackHit: null, source: null, target: enemy.ref, parameters: hit(2000, "TRUE") }).state;
    state = advanceTo(state, state.tick + 2);
    const lowAgain = hp(state, enemy.ref);
    state = damage(state, { attackHit: null, source: null, target: enemy.ref, parameters: hit(100, "TRUE") }).state;
    near(lowAgain - hp(state, enemy.ref), 100 * (1 + p.talent.ratio));
    state = update(update(state, enemy.ref, disappear()), enemy.ref, appear([7, 1]));
    state = advanceTo(state, state.tick + 2);
    const outside = hp(state, enemy.ref);
    state = damage(state, { attackHit: null, source: null, target: enemy.ref, parameters: hit(100, "TRUE") }).state;
    near(outside - hp(state, enemy.ref), 100);
});

test("S1 supplies two-target attacks even before T2 unlock, with speed reduction only in its field", () => {
    const p = resolve({ ...profile, elite: 1, level: 70, skillIndex: 0, skillLevel: 7 }, tables);
    const source = placeOperator(battle(), create(p), [2, 1]);
    const trainingAction = { speed: attribute(100, 10), interval: attribute(30, 1), engagementAttack: null, definitions: [] };
    const a = target(source.state, [3, 1], { action: trainingAction });
    const b = target(a.state, [3, 0], { action: trainingAction });
    const outside = target(b.state, [7, 1], { action: trainingAction });
    const started = chargeAndActivate(outside.state, source.ref, p.skill.cost);
    let state = started.state;
    near(resolveSpeed(a.ref.get(state)), 100 + p.skill.speed);
    near(resolveSpeed(b.ref.get(state)), 100 + p.skill.speed);
    near(resolveSpeed(outside.ref.get(state)), 100);
    state = advanceUntil(state, current => hp(current, a.ref) < 10000 && hp(current, b.ref) < 10000, 80);
    state = finish(state, started.value);
    near(resolveSpeed(a.ref.get(state)), 100);
});

test("T2 attacks two enemies with independent module cold rolls", () => {
    const p = resolve({ ...profile, module: { id: "uniequip_002_slbell", level: 3 } }, tables);
    const source = placeOperator(battle([], { rngState: 8 }), create(p), [2, 1]);
    const stats = health(10000, { defense: attribute(100), resistance: attribute(50) });
    const a = target(source.state, [3, 1], { vitality: stats });
    const b = target(a.state, [3, 0], { vitality: stats });
    const c = target(b.state, [4, 1], { vitality: stats });
    let state = advanceUntil(c.state, current => [a,b,c].filter(enemy => hp(current, enemy.ref) < 10000).length === 2, 100);
    assert.equal([a,b,c].filter(enemy => hp(state, enemy.ref) === 10000).length, 1);
    assert.equal([a,b,c].filter(enemy => forHost(state, enemy.ref).some(effect => effect.definition === coldForEnemy)).length, 1);
});

test("S2 lowers both defenses of all contacts, independently for each source", () => {
    const p = resolve(profile, tables);
    const source = placeOperator(battle(), create(p), [2, 1]);
    const stats = health(10000, { defense: attribute(100), resistance: attribute(50) });
    const a = target(source.state, [3, 1], { vitality: stats });
    const b = target(a.state, [3, 0], { vitality: stats });
    const c = target(b.state, [4, 1], { vitality: stats });
    const started = chargeAndActivate(c.state, source.ref, p.skill.cost);
    let state = started.state;
    for (const enemy of [a, b, c]) {
        near(vitality.resolveDefense(state, enemy.ref.get(state)), 100 * (1 + p.skill.defense));
        near(vitality.resolveResistance(state, enemy.ref.get(state)), 50 * (1 + p.skill.resistance));
    }
    const other = placeOperator(state, create(p), [2, 2]);
    const second = chargeAndActivate(other.state, other.ref, p.skill.cost);
    state = second.state;
    near(vitality.resolveDefense(state, a.ref.get(state)), 100 * (1 + p.skill.defense) ** 2);
    near(vitality.resolveResistance(state, a.ref.get(state)), 50 * (1 + p.skill.resistance) ** 2);
    state = finish(state, started.value);
    near(vitality.resolveDefense(state, a.ref.get(state)), 100 * (1 + p.skill.defense));
    state = finish(state, second.value);
    near(vitality.resolveDefense(state, a.ref.get(state)), 100);
    near(vitality.resolveResistance(state, a.ref.get(state)), 50);
});
