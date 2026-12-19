// Contract: [Mizuki](../../../../../../../docs/content/operators/specialist/ambusher/mizuki.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/specialist/ambusher/mizuki/parameters.js";
import { create } from "../../../../../dist/content/operators/specialist/ambusher/mizuki/unit.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { sourceFormula, targetFormula } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { heal } from "../../../../../dist/core/battle/resource/hp/healing/index.js";
import { isBound, isStunned } from "../../../../../dist/core/effects/abnormal/index.js";
import { invisibleRestriction } from "../../../../../dist/core/effects/visibility.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { setHook, setPosition, update } from "../../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const profile = { elite: 2, level: 90, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_mizuki", level: 3 };
const moduleY = { id: "uniequip_003_mizuki", level: 3 };
const setup = (changes = {}) =>
    placeOperator(battle([], { rngState: 7 }), create(resolve({ ...profile, ...changes }, tables)), [2, 2]);
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const attack = (state, ref) => resolveAttack(state, ref.get(state));
const hurt = (state, target, power) =>
    damage(state, { source: null, target, attackHit: null, parameters: parameters(power, "TRUE") }).state;
const release = state => advanceUntil(state, s => s.events.some(e => e.type === "ACTION_RELEASED"), 110);
const hits = state => state.events.filter(e => e.type === "DAMAGE");

test("T1 ranks locked targets by absolute HP at release, before any physical hit", () => {
    const host = setup({ module: { id: "uniequip_004_mizuki", level: 3 } });
    const first = target(host.state, [2, 2], { vitality: vitality(12000) });
    const armored = target(first.state, [3, 2], { vitality: vitality(10000, { defense: attribute(2000) }) });
    let state = step(hurt(armored.state, first.ref, 5650), []);
    state = hurt(state, armored.ref, 3900);
    const late = target(state, [2, 2], { vitality: vitality(3000) });
    state = release(late.state);
    assert.ok(hp(state, first.ref) < hp(state, armored.ref));
    assert.deepEqual(hits(state).map(e => [e.target, e.damageType]), [
        [first.ref, "PHYSICAL"], [armored.ref, "PHYSICAL"], [armored.ref, "ARTS"],
    ]);
    near(hits(state)[2].amount, attack(host.state, host.ref) * 0.5);
});

test("T1 never reallocates a slot lost to the physical hit", () => {
    const host = setup();
    const frail = target(host.state, [2, 2], { vitality: vitality(100) });
    const other = target(frail.state, [3, 2]);
    const state = release(other.state);
    assert.equal(frail.ref.get(state), undefined);
    assert.deepEqual(hits(state).map(e => e.damageType), ["PHYSICAL", "PHYSICAL"]);
});

test("T2 shares one bonus across half-health hidden air and ground contacts, clearing on healing or exit", () => {
    const host = setup({ potential: 5, module: moduleY });
    const base = attack(host.state, host.ref);
    const air = target(host.state, [3, 2], {
        layer: { type: "AIR" },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(0), restrictions: [
            { id: "test/invisible", group: null, value: invisibleRestriction },
        ] },
    });
    let state = step(hurt(air.state, air.ref, 5000), []);
    near(attack(state, host.ref), base * 1.22);
    const ground = target(state, [2, 2]);
    state = step(hurt(ground.state, ground.ref, 6000), []);
    near(attack(state, host.ref), base * 1.22);
    state = heal(state, { source: null, target: air.ref, parameters: { power: 1, multiplier: 1 } }).state;
    state = step(state, []);
    near(attack(state, host.ref), base * 1.22);
    state = step(update(state, ground.ref, setPosition([6, 2])), []);
    near(attack(state, host.ref), base);
});

test("S1 spends one charge, scales both hits separately and recovers SP during attack cooldown", () => {
    const host = setup({ skillLevel: 6 });
    const base = attack(host.state, host.ref);
    const enemy = target(skills.modify(host.state, host.ref, 18, false).state, [2, 2]);
    const state = release(enemy.state);
    near(hits(state)[0].amount, base * 2.2);
    near(hits(state)[1].amount, base);
    assert.equal(host.ref.get(state).skill.sp.value, 9);
    assert.equal(host.ref.get(advanceTo(state, 74)).skill.sp.value, 10);
});

test("S1 refunds a lost group only when no original target remains at release", () => {
    const host = setup();
    const one = target(skills.modify(host.state, host.ref, 7, false).state, [2, 2]);
    const two = target(one.state, [3, 2]);
    const partial = hurt(step(two.state, []), one.ref, 10000);
    const lost = advanceTo(hurt(partial, two.ref, 10000), 17);
    assert.equal(host.ref.get(lost).skill.sp.value, 7);
    assert.equal(lost.events.some(e => e.type === "ACTION_RELEASED"), false);
    const fired = release(partial);
    assert.equal(host.ref.get(fired).skill.sp.value, 0);
    near(hits(fired)[0].amount, attack(fired, host.ref) * 3);
});

test("S2 adds a third AMB-X slot and binds only the recipients of the interleaved Arts hits", () => {
    const host = setup({ skillIndex: 1, module: moduleX });
    let state = chargeAndRequest(host.state, host.ref, 15);
    const enemies = [];
    for (const maxHp of [10000, 13000, 11000, 12000]) {
        const enemy = target(state, [3, 2], { vitality: vitality(maxHp) });
        state = enemy.state;
        enemies.push(enemy.ref);
    }
    state = release(state);
    const power = attack(host.state, host.ref) * 1.3;
    near(hits(state)[0].amount, power);
    near(hits(state)[1].amount, power * 0.6);
    assert.deepEqual(hits(state).map(e => e.target), [0, 0, 1, 2, 2, 3, 3].map(i => enemies[i]));
    assert.deepEqual(enemies.map(ref => isBound(state, ref)), [true, false, true, true]);
    assert.equal(release(state).tick - state.tick, 60);
});

test("S3 counts a victim killed during output and stuns the other two without losing HP", () => {
    const host = setup({ skillIndex: 2 });
    const start = chargeAndRequest(host.state, host.ref, 60);
    const frail = target(start, [5, 2], { vitality: vitality(100) });
    const second = target(frail.state, [4, 2]);
    const third = target(second.state, [3, 2]);
    const pending = advanceTo(third.state, 30);
    assert.equal(host.ref.get(pending).skill.sp.value, 60);
    const state = release(pending);
    assert.equal(state.tick, 47);
    assert.equal(frail.ref.get(state), undefined);
    assert.ok(isStunned(state, second.ref) && isStunned(state, third.ref));
    assert.equal(hp(state, host.ref), hp(host.state, host.ref));
});

test("S3 excludes windup deaths and applies a single loss after both independent Y kill heals", () => {
    const host = setup({ skillIndex: 2, module: moduleY });
    const max = hp(host.state, host.ref);
    const start = chargeAndRequest(hurt(host.state, host.ref, max * 0.15), host.ref, 60);
    const one = target(start, [2, 2], { vitality: vitality(100) });
    const two = target(one.state, [3, 2], { vitality: vitality(3000) });
    const three = target(two.state, [4, 2]);
    const state = release(hurt(advanceTo(three.state, 35), three.ref, 10000));
    const hpEvents = state.events.filter(e => (e.type === "HEAL" || e.type === "DAMAGE") && e.target === host.ref);
    assert.deepEqual(hpEvents.map(e => e.type), ["HEAL", "HEAL", "DAMAGE"]);
    near(hp(state, host.ref), max * 0.88);
});

test("S3 self-loss retains its owner but only the target formula modifies its power", () => {
    const host = setup({ skillIndex: 2 });
    const max = hp(host.state, host.ref);
    const enemy = target(host.state, [3, 2]);
    const scale = (key, multiplier) => setHook(key, {
        id: "test/loss", priority: 0,
        accepts: (_state, { request }) => request.nature === "LOSS" && request.source === host.ref,
        invoke: (state, _context, value) => ({
            state, value: { ...value, attack: { ...value.attack, power: value.attack.power * multiplier } },
        }),
    });
    let state = update(enemy.state, host.ref, scale(sourceFormula, 2));
    state = update(state, host.ref, scale(targetFormula, 0.5));
    state = release(chargeAndRequest(state, host.ref, 60));
    near(hp(state, host.ref), max * (1 - 0.12 * 0.5));
});
