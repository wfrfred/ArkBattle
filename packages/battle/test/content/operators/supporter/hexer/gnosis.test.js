// Contract: [灵知](../../../../../../../docs/content/operators/supporter/hexer/gnosis.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/supporter/hexer/gnosis/parameters.js";
import { create } from "../../../../../dist/content/operators/supporter/hexer/gnosis/unit.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { duration, install, remove } from "../../../../../dist/core/effect/index.js";
import {
    applyColdForEnemy,
    frozenForEnemy,
    frozenImmunity,
    frozenAnti,
    isFrozen,
    isCold,
    resolveResistance,
    stun,
} from "../../../../../dist/core/effects/abnormal/index.js";
import { fragile } from "../../../../../dist/core/effects/damage.js";
import { setPosition, update } from "../../../../../dist/core/unit/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { modify, resolveSpCapacity } from "../../../../../dist/core/unit/capability/skill/index.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

function setup(skillIndex, module = null) {
    const p = resolve(
        { elite: 2, level: 90, potential: 1, trust: 100, skillIndex, skillLevel: 10, module },
        tables,
    );
    return { ...placeOperator(battle(), create(p), [2, 1]), skill: p.skill };
}
const hp = (state, ref) => ref.get(state).vitality.health.hp;
function apply(state, host, definition, ticks) {
    return install(state, host, definition, {
        source: null,
        scopes: [],
        expiration: duration(ticks),
        enabled: true,
        durable: false,
        resistable: definition === frozenForEnemy,
    });
}

test("S1 strikes separately and each hit benefits from its own cold or paired freeze", () => {
    const source = setup(0);
    const enemy = target(source.state, [3, 1]);
    const power = resolveAttack(enemy.state, source.ref.get(enemy.state)) * source.skill.scale;
    let state = modify(enemy.state, source.ref, source.skill.sp.cost.default, false).state;
    state = advanceUntil(state, (current) => hp(current, enemy.ref) < 10000, 25);
    near(10000 - hp(state, enemy.ref), power * 1.25);
    const first = state.tick;
    state = advanceUntil(state, (current) => isFrozen(current, enemy.ref), 10);
    assert.equal(state.tick - first, 6);
    near(10000 - hp(state, enemy.ref), power * (1.25 + 1.5));
});

test("Ice responds to external cold and freeze, yielding to stronger fragility and withdrawing on exit", () => {
    const source = setup(1);
    const enemy = target(source.state, [3, 1]);
    let state = advanceTo(enemy.state, 2);
    const hit = () => {
        state = damage(state, {
            attackHit: null,
            source: null,
            target: enemy.ref,
            parameters: parameters(100, "TRUE"),
        }).state;
    };
    state = applyColdForEnemy(state, enemy.ref, null, 60);
    state = apply(state, enemy.ref, fragile("GENERAL", 0.4), 60).state;
    hit();
    near(hp(state, enemy.ref), 9860);
    const freeze = apply(state, enemy.ref, frozenForEnemy, 60);
    state = freeze.state;
    hit();
    near(hp(state, enemy.ref), 9710);
    state = remove(state, freeze.value);
    hit();
    near(hp(state, enemy.ref), 9570);
    state = applyColdForEnemy(state, enemy.ref, null, 60);
    state = advanceTo(update(state, enemy.ref, setPosition([7, 1])), 4);
    hit();
    near(hp(state, enemy.ref), 9430);
});

test("T2 begins after ten seconds, includes later Kjerag allies and ends on retreat", () => {
    const source = setup(1, { id: "uniequip_003_gnosis", level: 3 });
    let state = advanceTo(source.state, 299);
    assert.equal(resolveResistance(state, source.ref, stun).ordinary, null);
    state = advanceTo(state, 301);
    near(resolveResistance(state, source.ref, stun).ordinary, 0.5);
    const ally = target(state, [7, 1], {
        side: { value: "ALLY" },
        tags: { groups: ["kjerag"], filters: [] },
    });
    near(resolveAttack(ally.state, ally.ref.get(ally.state)), 11.5);
    near(resolveResistance(ally.state, ally.ref, stun).ordinary, 0.5);
    state = retreat(ally.state, source.ref);
    near(resolveAttack(state, ally.ref.get(state)), 10);
    assert.equal(resolveResistance(state, ally.ref, stun).ordinary, null);
});

test("S2 spends a partial second charge, resets recovery and inflicts only cold", () => {
    const source = setup(1);
    const enemy = target(advanceTo(source.state, 17), [3, 1]);
    let state = chargeAndRequest(enemy.state, source.ref, 2 * source.skill.sp.cost.default - 1);
    assert.equal(source.ref.get(state).skill.sp.value, 0);
    state = advanceUntil(state, (current) => isCold(current, enemy.ref), 30);
    assert.equal(isFrozen(state, enemy.ref), false);
    state = advanceUntil(state, (current) => source.ref.get(current).skill.activation === null, 50);
    state = advanceTo(state, state.tick + 25);
    assert.equal(source.ref.get(state).skill.sp.value, 0);
});

test("Charged S2 chooses direct freeze, pairing, immunity or Anti per target before the arts hit", () => {
    const source = setup(1, { id: "uniequip_002_gnosis", level: 3 });
    const direct = target(source.state, [3, 1], {
        vitality: vitality(10000, { resistance: attribute(30) }),
    });
    const paired = target(direct.state, [3, 0], { layer: { type: "AIR" } });
    const immune = target(paired.state, [3, 2]);
    const anti = target(immune.state, [4, 1]);
    let state = applyColdForEnemy(anti.state, paired.ref, null, 90);
    state = apply(state, immune.ref, frozenImmunity, 90).state;
    state = apply(state, anti.ref, frozenAnti, 90).state;
    state = chargeAndRequest(state, source.ref, resolveSpCapacity(state, source.ref.get(state)));
    state = advanceUntil(state, (current) => hp(current, direct.ref) < 10000, 30);
    const power = resolveAttack(state, source.ref.get(state)) * source.skill.scale;
    near(10000 - hp(state, direct.ref), power * 0.85 * 1.6);
    near(resolveAttack(state, direct.ref.get(state)), 9);
    assert.equal(isCold(state, direct.ref), false);
    assert.ok(isFrozen(state, paired.ref) && isCold(state, paired.ref));
    assert.ok(isCold(state, immune.ref) && !isFrozen(state, immune.ref));
    near(10000 - hp(state, anti.ref), power);
    assert.equal(isCold(state, anti.ref), false);
});

test("S3 prioritizes cold and unfrozen targets over frozen ones on each two-target release", () => {
    const source = setup(2);
    let state = chargeAndRequest(source.state, source.ref, 15);
    const frozen = target(state, [3, 1]);
    const ordinary = target(frozen.state, [3, 0]);
    const other = target(ordinary.state, [3, 2]);
    const cold = target(other.state, [4, 1]);
    state = apply(cold.state, frozen.ref, frozenForEnemy, 70).state;
    state = applyColdForEnemy(state, cold.ref, null, 70);
    state = advanceTo(state, 36);
    assert.ok(isFrozen(state, cold.ref));
    assert.equal(hp(state, frozen.ref), 10000);
    assert.equal([ordinary.ref, other.ref].filter((ref) => hp(state, ref) < 10000).length, 1);
});

test("S3 maintains a short freeze and clears paired holders but preserves direct freeze and spent cold roots", () => {
    const source = setup(2);
    let state = chargeAndRequest(source.state, source.ref, 15);
    state = advanceTo(state, source.skill.durationTicks - 12);
    const short = target(state, [3, 1]);
    const paired = target(short.state, [3, 0]);
    const direct = target(paired.state, [3, 2]);
    state = apply(direct.state, short.ref, frozenForEnemy, 4).state;
    state = apply(state, direct.ref, frozenForEnemy, 90).state;
    state = applyColdForEnemy(state, paired.ref, null, 90);
    state = applyColdForEnemy(state, paired.ref, null, 90);
    state = advanceTo(state, source.skill.durationTicks - 1);
    assert.ok(isFrozen(state, short.ref));
    state = advanceTo(state, source.skill.durationTicks + 17);
    const power = resolveAttack(state, source.ref.get(state)) * source.skill.scale;
    assert.ok(hp(state, short.ref) < 10000);
    near(10000 - hp(state, paired.ref), power * 1.5);
    near(10000 - hp(state, direct.ref), power * 1.5);
    assert.equal(isFrozen(state, short.ref), false);
    assert.equal(isFrozen(state, paired.ref), false);
    assert.ok(isCold(state, paired.ref) && isFrozen(state, direct.ref));
    state = applyColdForEnemy(state, paired.ref, null, 30);
    assert.equal(isFrozen(state, paired.ref), false);
});

test("S3 cannot detonate while stunned and still removes its own hold", () => {
    const source = setup(2);
    let state = chargeAndRequest(source.state, source.ref, 15);
    const enemy = target(advanceTo(state, source.skill.durationTicks - 12), [3, 1]);
    state = apply(enemy.state, enemy.ref, frozenForEnemy, 4).state;
    state = advanceTo(state, source.skill.durationTicks - 2);
    assert.ok(isFrozen(state, enemy.ref));
    state = apply(state, source.ref, stun, 60).state;
    state = advanceTo(state, source.skill.durationTicks + 17);
    assert.equal(isFrozen(state, enemy.ref), false);
    assert.equal(hp(state, enemy.ref), 10000);
});

test("S3 holds once per contact even if Anti clears the original freeze", () => {
    const source = setup(2);
    const enemy = target(source.state, [3, 1]);
    let state = apply(enemy.state, enemy.ref, frozenForEnemy, 15).state;
    state = chargeAndRequest(state, source.ref, 15);
    state = apply(state, enemy.ref, frozenAnti, 2).state;
    state = advanceTo(state, 3);
    state = apply(state, enemy.ref, frozenForEnemy, 3).state;
    state = advanceTo(state, 7);
    assert.equal(isFrozen(state, enemy.ref), false);
    state = advanceTo(update(state, enemy.ref, setPosition([7, 1])), 9);
    state = apply(state, enemy.ref, frozenForEnemy, 4).state;
    state = advanceTo(update(state, enemy.ref, setPosition([3, 1])), 15);
    assert.ok(isFrozen(state, enemy.ref));
    state = advanceTo(update(state, enemy.ref, setPosition([7, 1])), 17);
    assert.equal(isFrozen(state, enemy.ref), false);
});
