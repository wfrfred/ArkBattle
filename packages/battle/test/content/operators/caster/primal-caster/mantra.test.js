// Contract: [真言](../../../../../../../docs/content/operators/caster/primal-caster/mantra.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/caster/primal-caster/mantra/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/primal-caster/mantra/unit.js";
import { create as createMap } from "../../../../../dist/core/battlefield/map/map.js";
import { barrier } from "../../../../../dist/core/effects/protection/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import * as targeting from "../../../../../dist/core/battle/targeting/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import {
    applyParalysis,
    paralysisStacks,
    palsying,
    triggerParalysis,
} from "../../../../../dist/core/effects/abnormal/index.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { invisible, untargetable } from "../../../../../dist/core/effects/visibility.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { attribute, elemental, vitality } from "../../../../helpers/attribute.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndActivate,
    chargeAndRequest,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";

function parameters(skillIndex, options = {}) {
    return resolve(
        {
            elite: 2,
            level: 90,
            potential: 1,
            trust: 100,
            skillIndex,
            skillLevel: 10,
            module: null,
            ...options,
        },
        tables,
    );
}
function setup(skillIndex, state = battle()) {
    const params = parameters(skillIndex);
    return { ...placeOperator(state, create(params), [2, 1]), params };
}
const hits = (state) => state.events.filter((e) => e.type === "DAMAGE");
const shots = (state, id) =>
    projectiles
        .all(state)
        .filter((p) => p.definition.id === id)
        .toArray();
const overflow = (state) => shots(state, "projectile_chr_mantra_s3_2");
const sturdy = { vitality: vitality(100000), elemental: elemental(enemyBursts) };
function install(state, host, definition) {
    return effects.install(state, host, definition, {
        source: null,
        scopes: [],
        enabled: true,
        durable: false,
        resistable: false,
        expiration: { type: "INFINITE" },
    });
}

test("T1 shares the strongest retention roll while each caster deals damage only for a paralysis trigger", () => {
    const first = setup(0, battle([], { rngState: 8 }));
    const enhanced = parameters(0, {
        potential: 5,
        module: { id: "uniequip_002_mantra", level: 3 },
    });
    const second = placeOperator(first.state, create(enhanced), [1, 1]);
    const enemy = target(second.state, [7, 1]);
    const direct = install(advanceTo(enemy.state, 16), enemy.ref, palsying);
    assert.deepEqual(hits(direct.state), []);
    const state = triggerParalysis(
        applyParalysis(effects.remove(direct.state, direct.value), enemy.ref, 1),
        enemy.ref,
    );
    // Seed 8 draws 0.156, between the two retention probabilities.
    assert.equal(paralysisStacks(state, enemy.ref), 1);
    assert.equal(hits(state).length, 2);
    near(hits(state)[0].amount, first.params.attributes.attack * 1.35);
    near(hits(state)[1].amount, enhanced.attributes.attack * 1.7);
});

function birth(state, position, startPosition = position) {
    return target(
        state,
        position,
        {
            route: { alwaysCheckCurrentPoint: true },
            locomotion: {
                speed: attribute(1),
                halfBodyWidth: 0,
                steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 },
            },
        },
        {
            locomotion: { mode: "WALK" },
            route: { plan: { startPosition, checkpoints: [], destination: null }, offset: [0, 0] },
        },
    );
}

test("T2 chooses one nearest lowland entrance once, then delays and revalidates only new births", () => {
    const left = [0, 1],
        right = [4, 1];
    const map = createMap(
        3,
        8,
        battle().battlefield.map.tiles,
        [left, right, [6, 1]].map((position) => ({ type: "START", position })),
        [],
    );
    const old = birth(battle([], { map, rngState: 7 }), left);
    const host = setup(0, old.state);
    const a = birth(host.state, left);
    const b = birth(a.state, right);
    const invalid = birth(b.state, left, [6, 1]);
    const blocked = birth(invalid.state, left);
    let state = install(blocked.state, blocked.ref, untargetable).state;
    state = advanceTo(state, 3);
    assert.equal(paralysisStacks(state, a.ref), 0);
    state = advanceTo(state, 4);
    assert.deepEqual(
        [old, a, b, invalid, blocked].map((enemy) => paralysisStacks(state, enemy.ref)),
        [0, 1, 0, 0, 0],
    );
});

test("S1's own neural burst qualifies the same projectile for its bonus", () => {
    const { state, ref, params } = setup(0);
    const victim = target(state, [4, 1], sturdy);
    const primed = ep.deal(victim.state, {
        source: null,
        target: victim.ref,
        attackType: "NONE",
        applyWay: "NONE",
        nature: "DAMAGE",
        parameters: { type: "NEURAL", power: 500 },
    }).state;
    const charged = skills.modify(primed, ref, params.skill.sp.cost.default, false).state;
    const hit = advanceUntil(charged, (current) => hits(current).length > 0, 25);
    assert.deepEqual(
        hits(hit).map((e) => [e.damageType, e.amount]),
        [
            ["ARTS", params.attributes.attack * 3.25],
            ["ELEMENTAL", 6000],
            ["ELEMENTAL", params.attributes.attack * 2],
        ],
    );
});

test("S2 can still deal the independent neural bonus after an arts barrier blocks its hit", () => {
    const { state, ref, params } = setup(1);
    const victim = target(state, [4, 1], sturdy);
    const burst = ep.deal(victim.state, {
        source: null,
        target: victim.ref,
        attackType: "NONE",
        applyWay: "NONE",
        nature: "DAMAGE",
        parameters: { type: "NEURAL", power: 1000 },
    }).state;
    const shielded = install(burst, victim.ref, barrier(5000, true, 0, ["ARTS"])).state;
    const start = chargeAndRequest(shielded, ref, params.skill.sp.cost.default);
    const hit = advanceUntil(start, (current) => hits(current).length > 0, 40);
    assert.deepEqual(
        hits(hit).map((e) => [e.damageType, e.amount]),
        [
            ["ARTS", 0],
            ["ELEMENTAL", params.attributes.attack * 0.25],
        ],
    );
});

test("S2 locks the primary, then seeks the nearest unvisited enemy on each arrival even after skill end", () => {
    const { state, ref, params } = setup(1);
    const primary = target(state, [5, 1], sturdy);
    const started = chargeAndRequest(primary.state, ref, params.skill.sp.cost.default);
    const windup = advanceTo(update(advanceTo(started, 12), primary.ref, appear([5.8, 1])), 29);
    assert.equal(shots(windup, "projectile_chr_mantra_s2").length, 0);
    const fired = advanceTo(windup, 30);
    assert.equal(shots(fired, "projectile_chr_mantra_s2").length, 1);
    const far = target(fired, [6.9, 1], sturdy);
    const nearAir = target(far.state, [6, 1], { ...sturdy, layer: { type: "AIR" } });
    let current = skills.cancel(nearAir.state, ref.get(nearAir.state).skill.activation.ref);
    for (const [enemy, scale] of [
        [primary, 2.4],
        [nearAir, 1.2],
        [far, 1.2],
    ]) {
        current = advanceUntil(current, (s) => hits(s).length > 0, 15);
        assert.equal(hits(current)[0].target, enemy.ref);
        near(hits(current)[0].amount, params.attributes.attack * scale);
        near(
            enemy.ref.get(current).elemental.ep.NEURAL,
            1000 - params.attributes.attack * scale * 0.18,
        );
    }
    assert.equal(shots(current, "projectile_chr_mantra_s2").length, 0);
});

test("S3 reveals and caps on contact, delays its own layers, reselects two targets at release and restores on exit", () => {
    const { state, ref, params } = setup(2);
    const first = target(state, [4, 1], sturdy);
    const hidden = target(first.state, [5, 2], sturdy);
    const start = chargeAndRequest(
        install(hidden.state, hidden.ref, invisible).state,
        ref,
        params.skill.sp.cost.default,
    );
    let current = advanceTo(start, 13);
    assert.equal(paralysisStacks(current, hidden.ref), 0);
    assert.ok(targeting.damage(ref.get(current))(current)(hidden.ref.get(current)));
    current = advanceTo(current, 14);
    assert.equal(paralysisStacks(current, hidden.ref), 2);
    current = update(current, hidden.ref, appear([7, 1]));
    const replacement = target(current, [4, 2], sturdy);
    current = advanceTo(replacement.state, 25);
    assert.equal(targeting.damage(ref.get(current))(current)(hidden.ref.get(current)), false);
    assert.equal(paralysisStacks(applyParalysis(current, hidden.ref, 1), hidden.ref), 3);
    assert.deepEqual(
        shots(current, "projectile_chr_mantra_s3")
            .map((shot) => shot.state.target.id)
            .sort(),
        [first.ref.id, replacement.ref.id].sort(),
    );
});

test("S3 empty opening preserves all three triggers for in-range allied activations", () => {
    const { state, ref, params } = setup(2);
    const ally = placeOperator(state, create(parameters(1)), [3, 1]);
    const distant = placeOperator(ally.state, create(parameters(1)), [0, 1]);
    let current = advanceTo(chargeAndRequest(distant.state, ref, params.skill.sp.cost.default), 15);
    const enemy = target(current, [5, 1], sturdy);
    current = chargeAndActivate(advanceTo(enemy.state, 16), distant.ref, 25).state;
    assert.equal(paralysisStacks(current, enemy.ref), 0);
    for (let i = 0; i < 4; i++) {
        const active = chargeAndActivate(current, ally.ref, 25);
        assert.ok(active.value);
        current = skills.finish(active.state, active.value);
    }
    assert.equal(paralysisStacks(current, enemy.ref), 2);
    current = skills.cancel(current, ref.get(current).skill.activation.ref);
    assert.equal(overflow(current).length, 4);
    assert.equal(paralysisStacks(applyParalysis(current, enemy.ref, 1), enemy.ref), 3);
});

test("S3 queues an existing excess layer before its own two, spaces the next launch and flushes the rest on interruption", () => {
    const { state, ref, params } = setup(2);
    const primary = target(state, [5, 1], sturdy);
    const neighbor = target(primary.state, [6, 1], sturdy);
    const stacked = applyParalysis(neighbor.state, primary.ref, 3);
    let current = advanceTo(chargeAndRequest(stacked, ref, params.skill.sp.cost.default), 11);
    assert.equal(paralysisStacks(current, primary.ref), 2);
    current = advanceUntil(current, (s) => overflow(s).length > 0, 4);
    const first = current.tick;
    current = advanceUntil(current, (s) => hits(s).length > 0, 2);
    assert.equal(hits(current)[0].target, primary.ref);
    near(hits(current)[0].amount, params.attributes.attack * 3.75 * 1.85);
    current = advanceUntil(current, (s) => hits(s).length > 0, 12);
    assert.equal(hits(current)[0].target, neighbor.ref);
    current = advanceUntil(current, (s) => overflow(s).length > 0, 50);
    assert.equal(current.tick - first, 48);
    current = skills.cancel(current, ref.get(current).skill.activation.ref);
    assert.equal(overflow(current).length, 2);
});
