// Contract: [霍尔海雅](../../../../../../../docs/content/operators/caster/core-caster/hoolheyak.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "../../../../../dist/core/battle/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { install, duration } from "../../../../../dist/core/effect/index.js";
import {
    isLevitated,
    isSilenced,
    levitateImmunity,
    silenceImmunity,
} from "../../../../../dist/core/effects/abnormal/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import {
    hasExecution,
    resolveBaseInterval,
    setSpeedContribution,
} from "../../../../../dist/core/unit/capability/action/index.js";
import { setHitRateContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { shiftable } from "../../../../../dist/core/unit/capability/shifting/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    deployOperator,
    near,
    target,
} from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/caster/core-caster/hoolheyak/parameters.js";
import * as hoolheyak from "../../../../../dist/content/operators/caster/core-caster/hoolheyak/unit.js";

function caster(skillIndex, module = null, rngState = 7) {
    const p = resolve(
        { elite: 2, level: 90, potential: 1, trust: 100, skillLevel: 10, skillIndex, module },
        tables,
    );
    return { ...deployOperator(hoolheyak, p, [1, 1], { rngState }), power: p.attributes.attack };
}

function enemy(state, position, overrides = {}) {
    return target(
        state,
        position,
        {
            locomotion: {
                speed: attribute(1),
                halfBodyWidth: 0.1,
                steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
            },
            shiftable: {
                massLevel: attribute(4),
                restrictions: [],
                body: {
                    mass: 1,
                    frictionFactor: 0,
                    shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 },
                },
            },
            ...overrides,
        },
        { locomotion: { mode: "WALK" } },
    );
}

function observe(state, ticks) {
    const hits = [];
    for (let i = 0; i < ticks; i++) {
        state = step(state, []);
        hits.push(...state.events.filter((event) => event.type === "DAMAGE"));
    }
    return { state, hits };
}
function accuracy(state, ref, rate) {
    return update(
        state,
        ref,
        setHitRateContribution("ARTS", {
            id: "test/accuracy",
            group: null,
            value: [modifier({ finalScaler: rate })],
        }),
    );
}

function immune(victim, definition) {
    return install(victim.state, victim.ref, definition, {
        source: null,
        scopes: [],
        expiration: duration(30),
        enabled: true,
        durable: false,
        resistable: false,
    }).state;
}

test("S1 counts valid targets at launch and lifts before the airborne bonus and silence", () => {
    const { state, ref, power } = caster(0);
    const first = enemy(state, [3, 1]);
    const second = enemy(first.state, [3, 2]);
    const locked = advanceTo(skills.modify(second.state, ref, 7, false).state, 5);
    const early = observe(remove(locked, second.ref, { reason: "EXIT" }), 16);
    near(early.hits[0].amount, power * 3 * 1.2);
    assert.ok(isLevitated(early.state, first.ref));
    assert.ok(isSilenced(early.state, first.ref));
    assert.ok(isLevitated(advanceTo(early.state, 90), first.ref));

    const launched = advanceUntil(locked, (s) => projectiles.all(s).toArray().length === 2, 12);
    const late = observe(remove(launched, second.ref, { reason: "EXIT" }), 10);
    near(late.hits[0].amount, power * 3);
    assert.equal(isLevitated(late.state, first.ref), false);
    assert.equal(isSilenced(late.state, first.ref), false);
});

test("levitation immunity leaves S1 arts damage without the airborne effects", () => {
    const { state, ref, power } = caster(0);
    const victim = enemy(state, [2, 1]);
    const result = observe(
        skills.modify(immune(victim, levitateImmunity), ref, 7, false).state,
        24,
    );
    near(result.hits[0].amount, power * 3);
    assert.equal(isLevitated(advanceTo(result.state, 32), victim.ref), false);
    assert.equal(isSilenced(result.state, victim.ref), false);
});

test("ISW alpha retains airborne scaling through silence immunity but grants no penetration outside its mode", () => {
    const { state, power } = caster(0, { id: "uniequip_004_heyak", level: 3 });
    const victim = target(state, [2, 1], {
        layer: { type: "AIR" },
        vitality: vitality(10000, { resistance: attribute(30) }),
    });
    const result = observe(immune(victim, silenceImmunity), 24);
    near(result.hits[0].amount, power * 1.45 * 0.7);
    assert.equal(isSilenced(result.state, victim.ref), false);
});

test("Y3 removes mass loss at half HP and grants arts fragility only below half", () => {
    const { state } = caster(0, { id: "uniequip_003_heyak", level: 3 });
    const victim = enemy(state, [2, 1]);
    const arts = (state, power) =>
        damage.deal(
            state,
            damage.createRequest({
                source: null,
                target: victim.ref,
                applyWay: "NONE",
                attackHit: null,
                parameters: { type: "ARTS", attack: { power } },
            }),
        ).state;
    const full = step(victim.state, []);
    assert.equal(shiftable.resolveMassLevel(full, victim.ref.get(full)), 3);
    const half = step(arts(full, 5000), []);
    assert.equal(shiftable.resolveMassLevel(half, victim.ref.get(half)), 4);
    const below = arts(half, 100);
    near(victim.ref.get(below).vitality.health.hp, 4900);
    const amplified = arts(step(below, []), 100);
    near(victim.ref.get(amplified).vitality.health.hp, 4780);
});

test("S2 pays before its six-tick attack lock while S3 pays after its eight-tick startup", () => {
    const volley = caster(1);
    const victim = enemy(volley.state, [2, 1]);
    const paid = chargeAndRequest(victim.state, volley.ref, 5);
    const active = volley.ref.get(paid).skill;
    assert.equal(active.sp.value, 0);
    assert.equal(active.activation.startedAtTick, paid.tick);
    const waiting = advanceTo(paid, paid.tick + 6);
    assert.equal(hasExecution(waiting, volley.ref, null), false);
    assert.ok(hasExecution(step(waiting, []), volley.ref, "hoolheyak/s2"));

    const wind = caster(2);
    const opening = chargeAndRequest(wind.state, wind.ref, 15);
    const unpaid = advanceTo(opening, opening.tick + 8);
    assert.equal(wind.ref.get(unpaid).skill.sp.value, 60);
    assert.equal(wind.ref.get(unpaid).skill.activation, null);
    const switched = step(unpaid, []);
    const skill = wind.ref.get(switched).skill;
    assert.equal(skill.sp.value, 0);
    assert.equal(skill.activation.startedAtTick, opening.tick + 8);
});

test("S2 shares a failed attack roll across nine reselected shots but still rolls levitation per hit", () => {
    const { state, ref } = caster(1, null, 1);
    const first = enemy(state, [2, 1]);
    const second = enemy(first.state, [3, 1]);
    const cast = chargeAndRequest(accuracy(second.state, ref, 0.5), ref, 5);
    const result = observe(cast, 50);
    assert.equal(result.hits.length, 9);
    assert.ok(result.hits.every((hit) => hit.amount === 0));
    assert.deepEqual(
        new Set(result.hits.map((hit) => hit.targetUnitId)),
        new Set([first.ref.id, second.ref.id]),
    );
    assert.ok(isLevitated(result.state, first.ref));
    assert.equal(isLevitated(result.state, second.ref), false);
});

test("S3 rounds the scaled delay to even and caps the animation independently of cooldown", () => {
    const { state, ref } = caster(2);
    const victim = enemy(state, [4, 1]);
    const attacking = (s) => hasExecution(s, ref, "hoolheyak/s3");
    function start(speedBonus) {
        const modified = update(
            victim.state,
            ref,
            setSpeedContribution({
                id: "test/speed",
                group: null,
                value: [modifier({ addition: speedBonus })],
            }),
        );
        return advanceUntil(chargeAndRequest(modified, ref, 15), attacking, 12);
    }
    const launchDelay = (started) =>
        advanceUntil(started, (s) => projectiles.all(s).some(() => true), 20).tick - started.tick;

    // An 80-tick period scales the explicit delay to 12.5 ticks.
    assert.equal(launchDelay(start(12.5)), 12);
    const slow = start(-50);
    assert.equal(launchDelay(slow), 18);
    const ended = advanceUntil(slow, (s) => !attacking(s), 120);
    assert.equal(ended.tick - slow.tick, 115);
});

test("S3 hits only the first target of each lane and reaches maximum power during flight", () => {
    const { state, ref, power } = caster(2);
    const nearLane = enemy(state, [2.49, 1]);
    const behind = enemy(nearLane.state, [3, 1]);
    const left = enemy(behind.state, [3.45, 2]);
    const right = enemy(left.state, [4, 0]);
    const cast = chargeAndRequest(right.state, ref, 15);
    const result = observe(cast, 108);
    assert.equal(resolveBaseInterval(ref.get(result.state)), 90);
    assert.deepEqual(
        result.hits.map((hit) => hit.targetUnitId),
        [nearLane.ref.id, left.ref.id, right.ref.id],
    );
    near(result.hits[0].amount, power * 1.2 * (2.8 + (1.4 * 0.9) / 1.771234));
    for (const hit of result.hits.slice(1)) near(hit.amount, power * 1.2 * 4.2);
    assert.ok(isLevitated(result.state, right.ref));
    assert.ok(isSilenced(result.state, right.ref));
});

test("S3 winds keep independent hit rolls and cached attack after the source leaves", () => {
    const { state, ref, power } = caster(2, { id: "uniequip_002_heyak", level: 3 });
    const stats = { vitality: vitality(10000, { resistance: attribute(30) }) };
    const center = enemy(state, [4, 1], stats);
    const left = enemy(center.state, [4, 2], stats);
    const right = enemy(left.state, [4, 0], stats);
    const cast = chargeAndRequest(accuracy(right.state, ref, 0.5), ref, 15);
    const launched = advanceUntil(cast, (s) => projectiles.all(s).toArray().length === 3, 30);
    const result = observe(remove(launched, ref, { reason: "EXIT" }), 86);
    const hits = result.hits.filter((hit) => hit.amount > 0);
    assert.equal(hits.length, 1);
    near(hits[0].amount, power * 4.2 * 0.7);
    for (const victim of [center, left, right]) assert.ok(isLevitated(result.state, victim.ref));
});
