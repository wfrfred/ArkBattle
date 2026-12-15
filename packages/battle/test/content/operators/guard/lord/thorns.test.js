// Contract: [Thorns](../../../../../../../docs/content/operators/guard/lord/thorns.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { attribute, elemental, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { placeOperator, target, advanceUntil, advanceTo, chargeAndRequest, near } from "../../../../helpers/scenario.js";
import { create } from "../../../../../dist/content/operators/guard/lord/thorns/unit.js";
import { resolve } from "../../../../../dist/content/operators/guard/lord/thorns/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { advance as block } from "../../../../../dist/core/battle/blocking/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveRecoverySpeed, resolveMaxHp } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { remove, update, setPosition } from "../../../../../dist/core/unit/index.js";

const base = { elite: 2, level: 90, potential: 1, trust: 100, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_thorns", level: 3 };
const delta = level => ({ id: "uniequip_003_thorns", level });

function setup(skillIndex, module = null) {
    const data = resolve({ ...base, skillIndex, module }, tables);
    const definition = create(data);
    return { ...placeOperator(battle(), definition, [2, 1]), definition, attack: data.attributes.attack };
}

function enemy(state, position, overrides = {}, initial = {}) {
    return target(state, position, { elemental: elemental(enemyBursts), vitality: vitality(50000), ...overrides }, initial);
}

function incoming(state, source, target, attackType = "NORMAL") {
    return damage(state, { source, target, attackType, attackHit: "HIT_FAILED", parameters: parameters(100, "ARTS") }).state;
}

const hits = state => state.events.filter(event => event.type === "DAMAGE");
const hasPhysical = state => hits(state).some(e => e.damageType === "PHYSICAL");

test("Thorn reacts to cancelled NORMAL, locks four nearby targets, and does not interrupt regeneration", () => {
    const host = setup(1, delta(1));
    const far = enemy(host.state, [7, 1]);
    const first = enemy(far.state, [2.5, 1], {
        blockable: { volume: 1, restrictions: [] },
        locomotion: { halfBodyWidth: 0, speed: attribute(1), steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } },
    }, { locomotion: { mode: "WALK" } });
    const air = enemy(first.state, [4, 2], { layer: { type: "AIR" } });
    const third = enemy(air.state, [3, 1]);
    const fourth = enemy(third.state, [4, 1]);
    const spare = enemy(fourth.state, [5, 1]);
    let state = chargeAndRequest(block(spare.state), host.ref, 25);
    assert.deepEqual(host.ref.get(state).range.tiles, []);
    state = damage(state, { source: far.ref, target: host.ref, attackType: "SPLASH", attackHit: null, parameters: parameters(800, "TRUE") }).state;
    state = advanceTo(state, 62);
    assert.equal(first.ref.get(state).vitality.health.hp, 50000);
    const hp = host.ref.get(state).vitality.health.hp;
    const regen = resolveMaxHp(host.definition.vitality, host.ref.get(state).vitality) * 0.035;
    near(resolveRecoverySpeed(state, host.ref.get(state)), regen);
    const start = state.tick;
    state = incoming(state, far.ref, host.ref);
    state = remove(state, third.ref, { reason: "EXIT" });
    state = advanceTo(state, start + 15);
    assert.equal(first.ref.get(state).vitality.health.hp, 50000);
    state = step(state, []);
    assert.deepEqual(hits(state).map(e => e.targetUnitId), [first.ref.id, air.ref.id, fourth.ref.id]);
    near(hits(state)[0].amount, host.attack * 1.6 * 0.8);
    near(host.ref.get(state).vitality.health.hp, hp + 16 * regen / 30);
    state = incoming(state, far.ref, host.ref);
    state = advanceTo(state, start + 46);
    assert.deepEqual(hits(state).map(e => e.amount), [125, 125, 125]);
    near(1000 - first.ref.get(state).elemental.ep.NEURAL, (host.attack * 1.6 * 0.8 + 125) * 0.1);
    assert.equal(spare.ref.get(state).vitality.health.hp, 50000);
    assert.equal(far.ref.get(state).vitality.health.hp, 50000);

    state = advanceTo(state, start + 75);
    state = incoming(state, far.ref, host.ref);
    state = advanceTo(state, start + 106);
    assert.deepEqual(hits(state).map(e => e.targetUnitId), [first.ref.id, air.ref.id, fourth.ref.id]);
    state = advanceTo(state, start + 136);
    assert.deepEqual(hits(state).map(e => e.amount), [125, 125, 125]);
});

test("X poison counts hits from ordinary and Thorn attacks on a single uninterrupted clock", () => {
    const host = setup(1, moduleX);
    const victim = enemy(host.state, [3, 1]);
    let state = advanceUntil(victim.state, hasPhysical, 30);
    const first = hits(state)[0].tick;
    state = chargeAndRequest(state, host.ref, 25);
    state = advanceTo(state, first + 31);
    assert.deepEqual(hits(state).map(e => e.amount), [135]);
    state = incoming(state, victim.ref, host.ref);
    state = advanceTo(state, first + 61);
    assert.deepEqual(hits(state).map(e => e.amount), [270]);
    state = advanceTo(state, first + 91);
    assert.deepEqual(hits(state).map(e => e.amount), [270]);
    state = advanceTo(state, first + 151);
    assert.equal(hits(state).length, 0);
});

test("Upgraded Delta Thorn deals injury without refreshing or applying corrosion", () => {
    const host = setup(1, delta(2));
    const victim = enemy(host.state, [3, 1]);
    let state = advanceUntil(victim.state, hasPhysical, 30);
    const first = hits(state)[0].tick;
    state = chargeAndRequest(state, host.ref, 25);
    const fresh = enemy(state, [4, 1]);
    state = advanceTo(fresh.state, first + 60);
    state = incoming(state, victim.ref, host.ref);
    state = advanceTo(state, first + 121);
    near(1000 - fresh.ref.get(state).elemental.ep.NEURAL, host.attack * 1.6 * 0.08);
    near(50000 - victim.ref.get(state).vitality.health.hp, host.attack * 0.8 + host.attack * 1.6 * 0.8 + 600);
});

test("Delta reads the ranged victim's current recovery type and retains its first poison after Thorns leaves", () => {
    const host = setup(0, delta(3));
    const victim = enemy(host.state, [3, 1], { action: {
        speed: attribute(100), interval: attribute(30), engagementAttack: null,
        definitions: [{ id: "scenario/ranged", normalAttack: true, applyWay: "RANGED", period: { type: "ATTACK_SPEED" },
            initialize: state => ({ state, value: {} }), prepare: state => ({ state, value: null }), onTick: state => state }],
    } });
    const state = advanceUntil(victim.state, hasPhysical, 30);
    for (const [type, expected, amount] of [["NEURAL", "ELEMENTAL", 1500], ["BURN", "ARTS", 600]]) {
        const burst = ep.deal(state, { source: null, target: victim.ref, attackType: "NONE", applyWay: "NONE", nature: "DAMAGE", parameters: { type, power: 1000 } });
        const next = advanceTo(burst.state, state.tick + 30);
        assert.deepEqual(hits(next).map(e => [e.damageType, e.amount]), [[expected, amount]]);
    }
    const next = placeOperator(remove(state, host.ref, { reason: "RETREAT" }), create(resolve({ ...base, skillIndex: 0, module: delta(2) }, tables)), [2, 1]);
    let current = advanceUntil(next.state, hasPhysical, 30);
    const epBefore = victim.ref.get(current).elemental.ep.NEURAL;
    current = advanceTo(current, state.tick + 30);
    assert.deepEqual(hits(current).map(e => e.amount), [600]);
    near(victim.ref.get(current).elemental.ep.NEURAL, epBefore);
});

test("Destreza removes the ranged penalty, expires once and becomes permanent only within the same deployment", () => {
    const host = setup(2);
    let state = advanceTo(host.state, 62);
    assert.ok(resolveRecoverySpeed(state, host.ref.get(state))>0);
    const victim = enemy(state, [5, 2]);
    state = step(chargeAndRequest(victim.state, host.ref, 15), []);
    assert.equal(resolveRecoverySpeed(state, host.ref.get(state)), 0);
    state = advanceUntil(state, hasPhysical, 30);
    near(hits(state)[0].amount, host.attack * 1.6);
    assert.equal(resolveSpeed(host.ref.get(state)), 125);
    state = update(state, victim.ref, setPosition([7, 1]));
    state = advanceUntil(state, current => host.ref.get(current).skill.activation === null, 900);
    assert.deepEqual(host.ref.get(state).range.tiles, host.definition.range.tiles);
    state = chargeAndRequest(state, host.ref, 15);
    assert.equal(host.ref.get(state).skill.activation.duration.type, "INFINITE");
    near(resolveAttack(state, host.ref.get(state)), host.attack * 2.2);
    assert.equal(resolveSpeed(host.ref.get(state)), 150);
    const next = placeOperator(remove(state, host.ref, { reason: "RETREAT" }), host.definition, [2, 1]);
    state = chargeAndRequest(next.state, next.ref, 15);
    assert.equal(next.ref.get(state).skill.activation.duration.type, "TIME");
});
