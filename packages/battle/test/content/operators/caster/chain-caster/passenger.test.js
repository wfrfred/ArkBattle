// Contract: [Passenger](../../../../../../../docs/content/operators/caster/chain-caster/passenger.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/caster/chain-caster/passenger/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/chain-caster/passenger/unit.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { clear, forHost } from "../../../../../dist/core/effect/index.js";
import { sluggish } from "../../../../../dist/core/effects/abnormal/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as offense from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove, setPosition, update } from "../../../../../dist/core/unit/index.js";
import { vitality } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndActivate,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { spawn } from "../../../../helpers/unit.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const x = { id: "uniequip_002_pasngr", level: 3 };
const y = { id: "uniequip_003_pasngr", level: 3 };

function setup(skillIndex, module = null) {
    const p = resolve(
        { elite: 2, level: 90, potential: 1, trust: 100, skillIndex, skillLevel: 10, module },
        tables,
    );
    return { ...placeOperator(battle(), create(p), [3, 1]), power: p.attributes.attack };
}
const hits = (state) => state.events.filter((event) => event.type === "DAMAGE");
const hp = (state, unit) => unit.ref.get(state).vitality.health.hp;
const strike = (state, source, unit, power) =>
    damage(state, {
        source,
        target: unit.ref,
        attackHit: null,
        parameters: parameters(power, "TRUE"),
    }).state;

test("S1 keeps its own slow and four links with CHA-X", () => {
    const caster = setup(0, x);
    let state = skills.modify(caster.state, caster.ref, 5, false).state;
    const enemies = [];
    for (let i = 0; i < 5; i++) {
        const enemy = target(state, [5 + i * 0.5, 1]);
        enemies.push(enemy);
        state = enemy.state;
    }
    state = advanceUntil(state, (s) => hits(s).length > 0, 20);
    assert.equal(hits(state).length, 4);
    near(hits(state)[0].amount, caster.power * 1.08 * 2.5 * 1.2);
    near(hits(state)[3].amount, hits(state)[0].amount * 0.9 ** 3);
    assert.equal(
        forHost(state, enemies[3].ref).find((e) => e.definition === sluggish).expiration.duration,
        45,
    );
});

test("S2 starts without targets, extends the front row and switches to five-target volleys", () => {
    const caster = setup(1, x);
    const active = chargeAndActivate(caster.state, caster.ref, 20);
    assert.ok(active.value);
    let state = active.state;
    near(actions.resolveBaseInterval(caster.ref.get(state)), 34.5);
    for (let i = 0; i < 5; i++) state = target(state, [7, i / 4]).state;
    const fired = advanceUntil(state, (s) => projectiles.all(s).some(() => true), 5);
    const stopped = skills.finish(fired, active.value);
    assert.equal(hits(stopped).length, 0);
    near(actions.resolveBaseInterval(caster.ref.get(stopped)), 69);
    const landed = advanceUntil(fired, (s) => hits(s).length > 0, 10);
    assert.equal(hits(landed).length, 5);
    near(hits(landed)[0].amount, caster.power * 1.38 * 1.2);
});

test("CHA-Y analysis applies at exactly 70% before damage and persists only for the same source", () => {
    const caster = setup(1, y);
    const enemy = target(caster.state, [5, 1]);
    const ally = target(enemy.state, [7, 1], { side: { value: "ALLY" } });
    const hurt = strike(ally.state, null, enemy, 3000);
    let state = advanceUntil(hurt, (s) => hits(s).length > 0, 25);
    near(hits(state)[0].amount, caster.power * 1.08 * 1.28);
    const before = hp(state, enemy);
    state = update(state, enemy.ref, setPosition([0, 1]));
    state = strike(state, ally.ref, enemy, 100);
    near(hp(state, enemy), before - 100);
    state = strike(state, caster.ref, enemy, 100);
    near(hp(state, enemy), before - 228);
    state = advanceTo(state, state.tick + 120);
    near(hp(strike(state, caster.ref, enemy, 100), enemy), before - 328);
});

test("Lone Soldier and CHA-X natural recovery poll nearby enemies, excluding hostile devices", () => {
    const caster = setup(2, x);
    const device = spawn(
        caster.state,
        {
            id: "device",
            hooks: Hooks.empty(),
            side: { value: "ENEMY" },
            vitality: vitality(),
            presence: {},
            hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
        },
        [3, 1],
    );
    function check(state, attack, recovery) {
        const unit = caster.ref.get(state);
        near(offense.resolveAttack(state, unit), caster.power * attack);
        near(skills.resolveRecoverySpeed(state, unit), recovery);
    }
    check(advanceTo(device.state, 5), 1, 1);
    const state = advanceTo(device.state, 6);
    check(state, 1.08, 1.25);
    const enemy = target(state, [3, 2]);
    check(advanceTo(enemy.state, 11), 1.08, 1.25);
    const occupied = advanceTo(enemy.state, 12);
    check(occupied, 1, 1);
    check(advanceTo(update(occupied, enemy.ref, setPosition([2, 2])), 18), 1.08, 1.25);
});

test("S3 resolves the highest current HP target's tile on release, then skips empty pulses and chains beyond the field", () => {
    const caster = setup(2, x);
    const big = target(caster.state, [1, 1], { vitality: vitality(30000), layer: { type: "AIR" } });
    const full = target(big.state, [6, 1]);
    const hurt = strike(full.state, null, big, 14000);
    const cast = chargeAndActivate(hurt, caster.ref, 30);
    const moved = update(cast.state, big.ref, setPosition([0.2, 1]));
    const released = advanceUntil(moved, (s) => projectiles.all(s).some(() => true), 10);
    assert.equal(released.tick, 9);
    assert.deepEqual([...projectiles.all(released)][0].position, [0, 1]);
    const empty = advanceTo(update(released, big.ref, setPosition([6, 1])), released.tick + 15);
    assert.equal(hits(empty).length, 0);
    const root = target(empty, [2, 1]);
    const outside = target(root.state, [3, 1]);
    const pulse = advanceTo(outside.state, released.tick + 30);
    assert.deepEqual(
        hits(pulse).map((e) => e.targetUnitId),
        [root.ref.id, outside.ref.id],
    );
    near(hits(pulse)[1].amount, hits(pulse)[0].amount * 0.9);
    assert.equal(
        forHost(pulse, root.ref).find((e) => e.definition === sluggish).expiration.duration,
        24,
    );
});

test("S3 waits half a second and delivers eight independent chains with the launch ATK", () => {
    const caster = setup(2, y);
    let group = caster.state;
    for (let i = 0; i < 5; i++) {
        group = target(group, [i / 4, 1], { vitality: vitality(100000) }).state;
    }
    const cast = chargeAndActivate(group, caster.ref, 30);
    const launched = advanceUntil(cast.state, (s) => projectiles.all(s).some(() => true), 10);
    let state = update(
        launched,
        caster.ref,
        offense.setAttackContribution({
            id: "test/late",
            group: null,
            value: [modifier({ addition: 500 })],
        }),
    );
    const times = [];
    const roots = new Set();
    for (let i = 1; i <= 120; i++) {
        state = advanceTo(state, launched.tick + i);
        const pulse = hits(state);
        if (pulse.length === 0) continue;
        times.push(i);
        roots.add(pulse[0].targetUnitId);
        assert.equal(pulse.length, 4);
        for (const hit of pulse) {
            near(hit.amount, caster.power * 1.08 * 1.5 * 1.28);
        }
    }
    assert.ok(roots.size > 1);
    assert.deepEqual(times, [15, 30, 45, 60, 75, 90, 105, 120]);
    assert.equal(
        projectiles.all(state).some(() => true),
        false,
    );
});

test("two S3 charges sample hit separately and retreat clears both fields after effects are cleared", () => {
    const caster = setup(2);
    const enemy = target(caster.state, [0, 1], { vitality: vitality(100000) });
    const miss = update(
        enemy.state,
        caster.ref,
        offense.setHitRateContribution("ARTS", {
            id: "test/miss",
            group: null,
            value: [modifier({ finalScaler: 0 })],
        }),
    );
    const cast = chargeAndActivate(miss, caster.ref, 60);
    const ready = advanceUntil(cast.state, (s) => cast.value.get(s) === undefined, 40);
    const second = skills.activate(
        update(ready, caster.ref, offense.removeHitRateContribution("ARTS", "test/miss")),
        skills.ref(caster.ref.get(ready).skill),
        null,
    );
    assert.ok(second.value);
    const both = advanceTo(second.state, ready.tick + 9);
    assert.equal([...projectiles.all(both)].length, 2);
    const firstPulse = advanceTo(both, 54);
    near(hp(firstPulse, enemy), 100000);
    const secondPulse = advanceTo(firstPulse, both.tick + 15);
    near(hp(secondPulse, enemy), 100000 - caster.power * 1.08 * 1.5 * 1.2);
    const finished = advanceUntil(secondPulse, (s) => second.value.get(s) === undefined, 20);
    const cleared = clear(finished, caster.ref);
    assert.equal([...projectiles.all(cleared)].length, 2);
    const withdrawn = remove(cleared, caster.ref, { reason: "RETREAT" });
    assert.equal(caster.ref.get(withdrawn), undefined);
    assert.equal(
        projectiles.all(withdrawn).some(() => true),
        false,
    );
});
