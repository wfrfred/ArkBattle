// Contract: [Talulah](../../../../../../../docs/content/operators/guard/primal-guard/talulah.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/guard/primal-guard/talulah/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/primal-guard/talulah/unit.js";
import { collisionImmunity } from "../../../../../dist/content/operators/guard/primal-guard/talulah/s3.js";
import { search } from "../../../../../dist/core/battle/blocking/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { isFeared } from "../../../../../dist/core/effects/abnormal/index.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { damageBlockOnce, dodge, shelter } from "../../../../../dist/core/effects/protection/index.js";
import { invisible } from "../../../../../dist/core/effects/visibility.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { remove, setHook, update } from "../../../../../dist/core/unit/index.js";
import { resolveAttack, setHitRateContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { attribute, elemental, vitality } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { advanceTo, advanceUntil, chargeAndActivate, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

function setup(skillIndex, options = {}) {
    const parameters = resolve({ elite: 2, level: 90, potential: 1, trust: 100, skillIndex, skillLevel: 10, module: null }, tables);
    const unit = placeOperator(battle([], options), create(parameters), [2, 1]);
    return { ...unit, attack: parameters.attributes.attack };
}

function incoming(state, host, source, overrides = {}) {
    return damage.deal(state, damage.createRequest({
        source, target: host, attackHit: null, applyWay: "RANGED",
        parameters: { type: "ARTS", attack: { power: 100 } }, ...overrides,
    }));
}

function burn(state, victim) {
    return ep.deal(state, {
        source: null, target: victim, attackType: "NONE", applyWay: "NONE", nature: "DAMAGE",
        parameters: { type: "BURN", power: 1000 },
    }).state;
}

const hits = state => state.events.filter(e => e.type === "DAMAGE");
const hp = (state, unit) => unit.get(state).vitality.health.hp;

test("idle amplification falls by one step per completed attack and burn uses mitigated arts damage", () => {
    const host = setup(1);
    const victim = target(advanceTo(host.state, 181), [3, 1], {
        elemental: elemental(enemyBursts), vitality: vitality(10000, { resistance: attribute(50) }),
    });
    const first = advanceUntil(victim.state, state => hits(state).length > 0, 20);
    near(hits(first)[0].amount, host.attack * 0.5 * 1.15);
    near(1000 - victim.ref.get(first).elemental.ep.BURN, hits(first)[0].amount * 0.11);
    const next = advanceUntil(first, state => hits(state).length > 0, 40);
    near(hits(next)[0].amount, host.attack * 0.5 * 1.125);
});

test("S1 follows the selected tile at release and fears a new ground occupant even on a failed hit", () => {
    const host = setup(0);
    const missed = update(host.state, host.ref, setHitRateContribution("ARTS", {
        id: "test/miss", group: null, value: [modifier({ finalScaler: 0 })],
    }));
    const primary = target(missed, [3, 1]);
    const charged = skills.modify(primary.state, host.ref, 8, false).state;
    let state = advanceTo(charged, 1);
    state = update(state, primary.ref, appear([5, 1]));
    const traveller = target(state, [5, 1], {
        route: { alwaysCheckCurrentPoint: true },
        locomotion: { speed: attribute(1), halfBodyWidth: 0, steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } },
    }, {
        locomotion: { mode: "WALK" },
        route: { plan: { startPosition: [5, 1], checkpoints: [], destination: null }, offset: [0, 0] },
    });
    state = advanceUntil(traveller.state, current => isFeared(current, traveller.ref), 15);
    assert.deepEqual(hits(state).map(e => e.targetUnitId), [primary.ref.id, traveller.ref.id]);
    assert.equal(hp(state, traveller.ref), 10000);
    assert.equal(hp(state, primary.ref), 10000);
});

test("S2 filters blocked and friendly fallback hits, accepts a miss and can open without a center", () => {
    const host = setup(1);
    const blocked = effects.install(host.state, host.ref, damageBlockOnce(2000), effectInitial);
    const result = incoming(blocked.state, host.ref, null);
    assert.equal(result.value.received.reason, "BLOCKED");
    assert.equal(host.ref.get(result.state).skill.activation, null);
    const friendly = incoming(host.state, host.ref, null, { killer: host.ref });
    assert.equal(host.ref.get(friendly.state).skill.activation, null);
    const dodging = effects.install(host.state, host.ref, dodge(1, ["ARTS"], 2000), effectInitial);
    const miss = incoming(dodging.state, host.ref, null);
    assert.equal(miss.value.received.reason, "MISS");
    assert.ok(host.ref.get(miss.state).skill.activation);
    const tail = advanceTo(miss.state, 39);
    assert.ok(host.ref.get(tail).skill.activation);
    assert.equal(host.ref.get(advanceTo(tail, 40)).skill.activation, null);
});

test("S2 counters an invisible airborne killer on a fresh round and heals per received amount including overkill", () => {
    const host = setup(1);
    const first = target(host.state, [2, 2], { layer: { type: "AIR" }, vitality: vitality(10) });
    const second = target(first.state, [2.7, 2], { elemental: elemental(enemyBursts) });
    const outside = target(second.state, [3.05, 2]);
    let state = effects.install(outside.state, first.ref, invisible, effectInitial).state;
    state = incoming(state, host.ref, null, { attackType: "BUFF", parameters: { type: "TRUE", attack: { power: 1000 } } }).state;
    const before = hp(state, host.ref);
    state = incoming(state, host.ref, null, { killer: first.ref, attackHit: "HIT_FAILED" }).state;
    const power = host.attack * 1.6 * 3;
    let firstHeal;
    state = update(state, host.ref, setHook(damage.completed, {
        id: "observe-counter", priority: 0,
        accepts: (_battle, { request }) => request.target === first.ref,
        invoke(battle) {
            firstHeal = hp(battle, host.ref) - before;
            return { state: battle, value: undefined };
        },
    }));
    state = advanceUntil(state, current => hits(current).some(e => e.targetUnitId === second.ref.id), 8);
    near(firstHeal, power * 0.05);
    near(hp(state, host.ref) - before, power * 0.05 * 2);
    near(1000 - second.ref.get(state).elemental.ep.BURN, power * 0.11);
    assert.equal(hp(state, outside.ref), 10000);
});

test("S2 falls back from an out-of-range attacker to a blocked enemy before a target in front", () => {
    const host = setup(1);
    const far = target(host.state, [6, 1]);
    const front = target(far.state, [3.3, 1]);
    const blocked = target(front.state, [1.7, 1], {
        blockable: { volume: 1, restrictions: [] },
        locomotion: { speed: attribute(1), halfBodyWidth: 0, steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } },
    }, { locomotion: { mode: "WALK" } });
    const started = incoming(search(blocked.state, host.ref), host.ref, far.ref);
    const state = advanceUntil(started.state, current => hits(current).length > 0, 8);
    assert.deepEqual(hits(state).map(e => e.targetUnitId), [blocked.ref.id]);
});

test("S2 mitigates the opening hit once and the original shelter wins a tie before yielding", () => {
    const host = setup(1);
    const weaker = effects.install(host.state, host.ref, shelter(0.2), effectInitial);
    const started = incoming(weaker.state, host.ref, null);
    near(started.value.received.amount, 9);
    const fixed = effects.install(started.state, host.ref, shelter(0.6), effectInitial);
    const tied = advanceTo(fixed.state, 18);
    assert.equal(fixed.value.get(tied).lifecycle, "INACTIVE");
    near(incoming(tied, host.ref, null).value.received.amount, 36);
    const passed = advanceTo(tied, 19);
    assert.equal(fixed.value.get(passed).lifecycle, "ACTIVE");
    near(incoming(passed, host.ref, null).value.received.amount, 36);
});

test("S2 refreshes the shared decay timer and enhanced attacks use block capacity", () => {
    const host = setup(1);
    const first = incoming(host.state, host.ref, null);
    let state = incoming(advanceTo(first.state, 60), host.ref, null).state;
    const a = target(advanceTo(state, 101), [3, 1]);
    const b = target(a.state, [3, 1]);
    state = advanceUntil(b.state, current => hits(current).length > 0, 20);
    assert.deepEqual(hits(state).map(e => e.targetUnitId), [a.ref.id, b.ref.id]);
    near(hits(state)[0].amount, host.attack * 2.2 * 1.025);
    state = advanceTo(state, 180);
    near(resolveAttack(state, host.ref.get(state)), host.attack * 2.2);
    state = advanceTo(state, 212);
    near(resolveAttack(state, host.ref.get(state)), host.attack * 1.6);
});

test("a burning enemy lays a trail that keeps its damage phase across tiles and brief absences", () => {
    const host = setup(1);
    const carrier = target(host.state, [5, 1], { elemental: elemental(enemyBursts) });
    const victim = target(carrier.state, [5, 1], { elemental: elemental(enemyBursts) });
    let state = advanceTo(burn(victim.state, carrier.ref), 9);
    const carrierHp = hp(state, carrier.ref);
    state = update(state, carrier.ref, appear([6, 1]));
    state = update(state, victim.ref, appear([6, 1]));
    state = advanceTo(state, 11);
    const amount = host.attack * 0.12;
    near(10000 - hp(state, victim.ref), amount);
    near(carrierHp - hp(state, carrier.ref), amount);
    near(1000 - victim.ref.get(state).elemental.ep.BURN, amount * 0.11);
    state = update(state, victim.ref, appear([5, 1]));
    near(10000 - hp(advanceTo(state, 19), victim.ref), 2 * amount);
    state = update(state, victim.ref, appear([7, 1]));
    near(10000 - hp(advanceTo(state, 19), victim.ref), amount);
    const returned = update(advanceTo(state, 15), victim.ref, appear([5, 1]));
    const before = advanceTo(returned, 18);
    near(10000 - hp(before, victim.ref), amount);
    near(10000 - hp(advanceTo(before, 19), victim.ref), 2 * amount);
    state = remove(state, host.ref, { reason: "EXIT" });
    state = update(state, victim.ref, appear([5, 1]));
    near(10000 - hp(advanceTo(state, 30), victim.ref), amount);
});

test("the 25th footprint fills the field, a revisit renews an existing tile and the next new tile is refused", () => {
    const host = setup(1, { columns: 32 });
    const carrier = target(host.state, [5, 1], { elemental: elemental(enemyBursts), layer: { type: "AIR" } });
    let state = burn(carrier.state, carrier.ref);
    for (let x = 5; x < 30; x++) {
        state = update(state, carrier.ref, appear([x, 1]));
        state = advanceTo(state, state.tick + 1);
    }
    state = update(state, carrier.ref, appear([5, 1]));
    state = advanceTo(state, 27);
    state = update(state, carrier.ref, appear([30, 1]));
    const refused = target(state, [30, 1]);
    state = advanceTo(refused.state, 50);
    assert.equal(hp(state, refused.ref), 10000);
    state = remove(state, carrier.ref, { reason: "EXIT" });
    const renewed = target(advanceTo(state, 92), [5, 1]);
    state = advanceTo(renewed.state, 104);
    near(10000 - hp(state, renewed.ref), host.attack * 0.12);
});

test("three fireballs share target attenuation and the next wave starts at full damage", () => {
    const host = setup(2);
    const lower = target(host.state, [1, 0], { elemental: elemental(enemyBursts), vitality: vitality(50000) });
    const middle = target(lower.state, [1, 1], { vitality: vitality(50000) });
    const upper = target(middle.state, [1, 2]);
    const primed = ep.deal(upper.state, {
        source: null, target: lower.ref, attackType: "NONE", applyWay: "NONE", nature: "DAMAGE",
        parameters: { type: "BURN", power: 500 },
    });
    const started = chargeAndActivate(primed.state, host.ref, 45);
    const first = advanceUntil(started.state, state => hits(state).length > 0, 15);
    const power = host.attack * 2.4 * 2.5;
    const amounts = state => hits(state).filter(e => e.targetUnitId === middle.ref.id).map(e => e.amount);
    assert.deepEqual(amounts(first), [power, power * 0.15, power * 0.15]);
    const last = hits(first).filter(e => e.targetUnitId === lower.ref.id).at(-1);
    assert.equal(last.damageType, "ELEMENTAL");
    near(last.amount, power * 0.15);
    const next = advanceUntil(first, state => amounts(state).length > 0, 85);
    near(amounts(next)[0], power);
});

test("S3 samples attack at launch, ignores collision immunity only for splash and reads burn at impact after STOP", () => {
    const host = setup(2, { rows: 8 });
    const immune = target(host.state, [1, 0], { elemental: elemental(enemyBursts), vitality: vitality(50000) });
    const pivot = target(immune.state, [2, 0], { layer: { type: "AIR" } });
    const marked = effects.install(pivot.state, immune.ref, collisionImmunity, effectInitial);
    const started = chargeAndActivate(marked.state, host.ref, 45);
    assert.equal([...projectiles.all(started.state)].length, 5);
    const stopped = skills.operate(started.state, started.value, "STOP");
    assert.ok(stopped.value);
    const state = advanceUntil(burn(stopped.state, immune.ref), current => hits(current).some(e => e.damageType === "ELEMENTAL"), 25);
    near(hits(state).find(e => e.damageType === "ELEMENTAL").amount, host.attack * 2.4 * 2.5);
    assert.ok(hits(state).some(e => e.targetUnitId === pivot.ref.id));
});

test("overdrive immediately shifts to thirteen lanes at the edge and repeats every sixty ticks", () => {
    const host = setup(2, { rows: 15 });
    const started = chargeAndActivate(host.state, host.ref, 45);
    const lanes = state => [...projectiles.all(state)].filter(shot => shot.position[0] === 0).map(shot => shot.position[1]);
    assert.deepEqual(lanes(started.state), [0, 1, 2, 3, 4]);
    const overload = advanceTo(started.state, 541);
    const expected = Array.from({ length: 13 }, (_, row) => row);
    assert.deepEqual(lanes(overload), expected);
    assert.deepEqual(lanes(advanceTo(overload, 601)), expected);
});
