// Contract: [Clementia](../../../../../docs/content/operators/guard/primal-guard/clementia.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { attribute, elemental, vitality } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../../helpers/effect.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { isContentEvent, step } from "../../../../../dist/core/battle/index.js";
import { createOverlay } from "../../../../../dist/core/battle/battlefield.js";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { bind, isolateImmunity, isForceDisarmed, isIsolated, selfBind, teleportImmunity } from "../../../../../dist/core/effects/abnormal/index.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { undead } from "../../../../../dist/core/effects/protection/index.js";
import { setTarget } from "../../../../../dist/core/unit/capability/locomotion/index.js";
import { setHitRateContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { setContribution } from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as hpDamage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { setHook, setPosition, update } from "../../../../../dist/core/unit/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import { clementiaBlinkImmunity, shuBlinkImmunity, yuBlinkImmunity } from "../../../../../dist/content/common/effects/blink.js";
import { resolve } from "../../../../../dist/content/operators/guard/primal-guard/clementia/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/primal-guard/clementia/unit.js";

function setup(skillIndex) {
    const config = { elite: 2, level: 90, potential: 1, trust: 100, skillIndex, skillLevel: 10, module: null };
    const operator = resolve(config, tables);
    const placed = placeOperator(battle([], { rngState: 201 }), create(operator), [1, 1]);
    return { ...placed, attack: operator.attributes.attack };
}

const hp = (state, ref) => ref.get(state).vitality.health.hp;
const erosion = (state, ref) => ref.get(state).elemental.ep.EROSION;
const released = state => state.events.some(event => event.type === "ACTION_RELEASED");
const vulnerable = { elemental: elemental(enemyBursts), vitality: vitality(50000) };
const miss = setHitRateContribution("PHYSICAL", {
    id: "test/blind", group: null, value: [modifier({ finalScaler: 0 })],
});

function traveler(state, position, mass, mode = "WALK") {
    return target(state, position, {
        ...vulnerable,
        layer: { type: mode === "WALK" ? "GROUND" : "AIR" },
        locomotion: {
            speed: attribute(0.1), halfBodyWidth: 0.1,
            steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
        },
        shiftable: {
            massLevel: attribute(mass), restrictions: [],
            body: { mass: 1, frictionFactor: 1, shape: { type: "CIRCLE", radius: 0.1, offset: [0, 0] } },
        },
    }, { locomotion: { mode } });
}

function burst(state, victim, type = "EROSION") {
    return ep.deal(state, {
        source: null, target: victim, attackType: "NONE", applyWay: "NONE", nature: "DAMAGE",
        parameters: { type, power: 1000 },
    }).state;
}

test("Clementia skips her attack roll when an earlier source formula converts physical damage to arts", () => {
    const host = setup(0);
    const victim = target(host.state, [2, 1]);
    const state = update(victim.state, host.ref, setHook(hpDamage.sourceFormula, {
        id: "convert", priority: 1,
        invoke: (state, _context, value) => ({ state, value: { ...value, type: "ARTS" } }),
    }));
    const hit = damage(state, {
        source: host.ref, target: victim.ref, attackHit: null, parameters: parameters(100),
    });
    assert.equal(hit.state.execution.rngState, state.execution.rngState);
});

test("Resistance counts the flank tile and an actual rear block, with stronger mitigation against sea monsters", () => {
    const host = setup(0);
    const flank = target(host.state, [0.7, 2]);
    const rear = target(flank.state, [1, 1], {
        tags: { groups: [], filters: ["seamonster"] },
        blockable: { volume: 1, restrictions: [] },
    });
    const blocked = update(acquire(rear.state, host.ref, rear.ref), rear.ref, setPosition([0, 1]));
    const hit = (state, source, type) => damage(state, {
        source, target: host.ref, attackHit: null, parameters: parameters(100, type),
    }).value.received.amount;
    near(hit(blocked, flank.ref, "ARTS"), 63);
    near(hit(blocked, rear.ref, "ARTS"), 45);
    near(hit(blocked, rear.ref, "TRUE"), 100);
    near(hit(update(rear.state, rear.ref, setPosition([0, 1])), rear.ref, "ARTS"), 90);
});

test("S1 converts the post-defense strike before the one-HP floor, only on a successful hit", () => {
    const host = setup(0);
    const victim = target(host.state, [2, 1], {
        ...vulnerable, vitality: vitality(100, { defense: attribute(500) }),
    });
    const protectedState = install(victim.state, victim.ref, undead, effectInitial).state;
    const charged = skills.modify(protectedState, host.ref, 2, false).state;
    const hit = advanceUntil(charged, released, 20);
    assert.equal(hp(hit, victim.ref), 1);
    near(1000 - erosion(hit, victim.ref), (host.attack * 2.9 - 500) * 0.35);
    const missed = advanceUntil(update(charged, host.ref, miss), released, 20);
    assert.equal(erosion(missed, victim.ref), 1000);
});

test("S2 transports bound walkers still present, respects independent immunities and charges actual mass", () => {
    const host = setup(1);
    let state = host.state;
    const excluded = [];
    for (const effect of [selfBind, teleportImmunity, isolateImmunity, shuBlinkImmunity, yuBlinkImmunity, clementiaBlinkImmunity]) {
        const unit = traveler(state, [2, 1], 1);
        excluded.push(unit.ref);
        state = install(unit.state, unit.ref, effect, effectInitial).state;
    }
    const rider = traveler(state, [2, 1], 8);
    const excess = traveler(rider.state, [2, 1], 1);
    state = install(excess.state, rider.ref, bind, effectInitial).state;
    state = advanceTo(chargeAndRequest(state, host.ref, 20), 40);
    assert.ok(isForceDisarmed(state, host.ref) && isIsolated(state, rider.ref));
    assert.ok(rider.ref.get(state).presence.present);
    for (const ref of [...excluded, excess.ref]) assert.ok(!isIsolated(state, ref));
    const landed = advanceTo(state, 64);
    assert.ok(!isForceDisarmed(landed, host.ref) && !isIsolated(landed, rider.ref));
    assert.deepEqual(rider.ref.get(landed).position, [4, 1]);
    assert.deepEqual(excess.ref.get(landed).position, [2, 1]);
    const cancelled = skills.cancel(state, host.ref.get(state).skill.activation.ref);
    assert.ok(!isForceDisarmed(cancelled, host.ref) && !isIsolated(cancelled, rider.ref));
});

test("S2 enforces the passenger limit even at zero mass", () => {
    const host = setup(1);
    let state = host.state;
    const riders = [];
    for (let index = 0; index < 16; index++) {
        const rider = traveler(state, [2, 1], 0);
        riders.push(rider.ref);
        state = rider.state;
    }
    state = advanceTo(chargeAndRequest(state, host.ref, 20), 35);
    assert.equal(riders.filter(ref => isIsolated(state, ref)).length, 15);
});

test("S2 releases a passenger that can no longer reach the pod without ending the voyage", () => {
    const host = setup(1);
    const rider = traveler(host.state, [2, 1], 2);
    let state = advanceTo(chargeAndRequest(rider.state, host.ref, 20), 36);
    assert.ok(isIsolated(state, rider.ref));
    state = createOverlay(state, "WALK", {
        cells: [[2, 1]], cost: 1, denyPassage: true, denyDepartures: [],
    }).state;
    state = step(state, []);
    assert.ok(!isIsolated(state, rider.ref) && isForceDisarmed(state, host.ref));
});

test("S2 stops at a closed edge and leaves a slowing vortex there with independent airborne pulses", () => {
    const host = setup(1);
    const air = traveler(host.state, [2, 1], 1, "FLY");
    let state = createOverlay(air.state, "WALK", {
        cells: [[2, 1]], cost: 1, denyPassage: false, denyDepartures: ["RIGHT"],
    }).state;
    state = advanceUntil(chargeAndRequest(state, host.ref, 20), s => isForceDisarmed(s, host.ref), 25);
    state = advanceUntil(state, s => !isForceDisarmed(s, host.ref), 25);
    const moving = setTarget({ nextPoint: [7, 1], goal: [7, 1] });
    const slowed = step(update(state, air.ref, moving), []);
    near(air.ref.get(slowed).position[0], 2.03);
    const outside = update(update(state, air.ref, setPosition([5, 1])), air.ref, moving);
    near(air.ref.get(step(outside, [])).position[0], 5.1);
    state = advanceTo(state, state.tick + 29);
    assert.equal(erosion(state, air.ref), 1000);
    state = step(state, []);
    assert.equal(erosion(state, air.ref), 800);
    near(50000 - hp(state, air.ref), host.attack * 3);
    const recovering = burst(state, air.ref);
    const second = advanceTo(recovering, recovering.tick + 30);
    near(hp(recovering, air.ref) - hp(second, air.ref), host.attack * 3);
    const ended = skills.cancel(state, host.ref.get(state).skill.activation.ref);
    near(air.ref.get(step(update(ended, air.ref, moving), [])).position[0], 2.1);
});

test("Losing the S2 primary before release starts a fresh swing without waiting out the old cooldown", () => {
    const host = setup(1);
    const primary = target(host.state, [2, 1]);
    const next = target(primary.state, [3, 1]);
    const started = state => state.events.find(event => isContentEvent(event, attackStarted));
    const swing = advanceUntil(chargeAndRequest(next.state, host.ref, 20), started, 75);
    assert.equal(started(swing).payload.targetUnitId, primary.ref.id);
    const killed = damage(swing, {
        source: null, target: primary.ref, attackHit: null, parameters: parameters(10000, "TRUE"),
    }).state;
    assert.equal(started(step(killed, [])).payload.targetUnitId, next.ref.id);
});

test("S2 keeps the primary multiplier for four neighbors and rolls separately against each original defense", () => {
    const host = setup(1);
    const main = target(host.state, [2, 1], { vitality: vitality(10000, { defense: attribute(100) }) });
    const neighbors = [];
    let state = main.state;
    for (let index = 0; index < 5; index++) {
        const other = target(state, [2, 2], { vitality: vitality(10000, { defense: attribute(200) }) });
        neighbors.push(other.ref);
        state = update(other.state, other.ref, setContribution("defense", {
            id: "test/shred", group: null, value: [modifier({ addition: -100 })],
        }));
    }
    state = advanceUntil(chargeAndRequest(state, host.ref, 20), released, 85);
    const power = host.attack * 2.5;
    near(10000 - hp(state, main.ref), power - 100);
    near(10000 - hp(state, neighbors[0]), power * 1.35 - 100);
    near(10000 - hp(state, neighbors[2]), power - 100);
    assert.equal(neighbors.filter(ref => hp(state, ref) < 10000).length, 4);
});

test("S3 normal swings inflict erosion on three targets without spending ammunition", () => {
    const host = setup(2);
    let state = host.state;
    const targets = [];
    for (let index = 0; index < 4; index++) {
        const victim = target(state, [2, 1], vulnerable);
        targets.push(victim.ref);
        state = victim.state;
    }
    state = update(state, targets[0], setHook(hpDamage.targetApplied, {
        id: "additional-hit", priority: 0,
        accepts: (_battle, { basis }) => basis.power > 100,
        invoke(battle, { request }) {
            const nested = hpDamage.apply({
                state: battle, request,
                value: { basis: { type: "PHYSICAL", power: 100 }, initial: { type: "NORMAL", amount: 100 } },
            });
            return { state: nested.state, value: undefined };
        },
    }));
    state = advanceUntil(chargeAndRequest(state, host.ref, 42), released, 30);
    near(50000 - hp(state, targets[0]), host.attack * 2.35 + 100);
    assert.equal(host.ref.get(state).skill.activation.duration.remaining, 10);
    for (const ref of targets.slice(0, 3)) near(1000 - erosion(state, ref), host.attack * 2.35 * 0.2);
    assert.equal(erosion(state, targets[3]), 1000);
});

test("S3 keeps deployment facing against a rear block and requires final physical damage for erosion", () => {
    const host = setup(2);
    const enemy = target(host.state, [0.7, 1], {
        ...vulnerable, blockable: { volume: 1, restrictions: [] },
    });
    let state = acquire(enemy.state, host.ref, enemy.ref);
    state = update(state, enemy.ref, setHook(hpDamage.targetFormula, {
        id: "convert", priority: 0,
        invoke: (state, _context, value) => ({ state, value: { ...value, type: "ARTS" } }),
    }));
    state = advanceUntil(chargeAndRequest(state, host.ref, 42), released, 30);
    assert.equal(host.ref.get(state).facing.direction, "RIGHT");
    assert.ok(hp(state, enemy.ref) < 50000);
    assert.equal(erosion(state, enemy.ref), 1000);
});

test("S3 reserves one tile, reselects its cross without extra erosion and completes the third pulse after STOP", () => {
    const host = setup(2);
    const marked = target(host.state, [6, 1], vulnerable);
    const other = target(marked.state, [6, 1], vulnerable);
    const diagonal = target(other.state, [7, 2], vulnerable);
    let state = advanceTo(chargeAndRequest(diagonal.state, host.ref, 42), 7);
    state = step(burst(state, diagonal.ref, "BURN"), []);
    assert.equal(host.ref.get(state).skill.activation.duration.remaining, 10);
    state = burst(burst(state, marked.ref), other.ref);
    state = step(state, []);
    state = update(state, marked.ref, setPosition([0, 0]));
    state = step(state, []);
    const active = host.ref.get(state).skill.activation;
    assert.equal(active.duration.remaining, 9);
    const late = target(update(state, host.ref, miss), [7, 1], vulnerable);
    state = install(late.state, late.ref, blockOnce(), effectInitial).state;
    const first = advanceUntil(state, s => hp(s, late.ref) < 50000, 30);
    near(50000 - hp(first, late.ref), host.attack * 2.5);
    const second = advanceTo(first, first.tick + 30);
    assert.equal(erosion(second, late.ref), 1000);
    near(hp(first, late.ref) - hp(second, late.ref), host.attack * 5.5);
    const stopped = skills.operate(second, active.ref, "STOP").state;
    assert.equal(host.ref.get(stopped).skill.activation, null);
    const third = advanceTo(stopped, stopped.tick + 30);
    near(hp(second, late.ref) - hp(third, late.ref), host.attack * (3 * 1.35 + 2.5));
    assert.equal(hp(third, marked.ref), hp(state, marked.ref));
    assert.equal(hp(third, diagonal.ref), hp(state, diagonal.ref));
    assert.equal(hp(advanceTo(third, third.tick + 30), late.ref), hp(third, late.ref));
});

test("Only the nearest eligible erosion burst receives the last rocket", () => {
    const host = setup(2);
    const far = target(host.state, [7, 2], vulnerable);
    const close = target(far.state, [5, 0], vulnerable);
    const air = target(close.state, [5, 1], { ...vulnerable, layer: { type: "AIR" } });
    let state = advanceTo(chargeAndRequest(air.state, host.ref, 42), 7);
    state = skills.consume(state, host.ref.get(state).skill.activation.ref, 9).state;
    state = step(burst(state, air.ref), []);
    assert.equal(host.ref.get(state).skill.activation.duration.remaining, 1);
    state = burst(burst(state, far.ref), close.ref);
    const fired = step(state, []);
    assert.equal(host.ref.get(fired).skill.activation, null);
    const first = advanceTo(fired, fired.tick + 30);
    near(hp(fired, close.ref) - hp(first, close.ref), host.attack * 5.5);
    assert.equal(hp(first, far.ref), hp(fired, far.ref));
    assert.equal(hp(first, air.ref), hp(fired, air.ref));
});
