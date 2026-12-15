// Contract: [逻各斯](../../../../../../../docs/content/operators/caster/core-caster/logos.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { attribute, elemental, vitality } from "../../../../helpers/attribute.js";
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
import { step } from "../../../../../dist/core/battle/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import {
    disarm,
    isSluggish,
    sluggishImmunity,
} from "../../../../../dist/core/effects/abnormal/index.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { undead } from "../../../../../dist/core/effects/protection/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as units from "../../../../../dist/core/unit/index.js";
import { resolve as resolveAttribute } from "../../../../../dist/core/unit/attribute.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveResistance } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolve } from "../../../../../dist/content/operators/caster/core-caster/logos/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/core-caster/logos/unit.js";

const delta = { id: "uniequip_002_logos", level: 3 };
function caster(skillIndex, module = null, rngState = 7) {
    const config = resolve(
        { elite: 2, level: 90, potential: 1, trust: 100, skillIndex, skillLevel: 10, module },
        tables,
    );
    return placeOperator(battle([], { rngState }), create(config), [1, 1]);
}

function apply(state, host, definition) {
    return effects.install(state, host, definition, {
        source: null,
        scopes: [],
        enabled: true,
        resistable: false,
        durable: false,
        expiration: { type: "INFINITE" },
    });
}

function arts(state, source, target, power, multiplier = 1) {
    return damage.deal(
        state,
        damage.createRequest({
            source,
            target,
            applyWay: "NONE",
            attackHit: null,
            parameters: { type: "ARTS", attack: { power, multiplier } },
        }),
    ).state;
}

function hits(state) {
    return state.events.filter((event) => event.type === "DAMAGE");
}

function volley(state, until) {
    const events = [];
    while (state.tick < until) {
        state = step(state, []);
        events.push(...hits(state));
    }
    return events;
}

test("Incision applies on the first hit, adds after scaling and lets other arts sources use the mark", () => {
    const source = caster(0);
    const victim = target(source.state, [2, 1], {
        vitality: vitality(5000, { resistance: attribute(40) }),
    });
    let state = arts(victim.state, source.ref, victim.ref, 500, 2);
    near(hits(state).at(-1).amount, 805);
    state = arts(state, null, victim.ref, 0);
    near(hits(state).at(-1).amount, 105);
});

test("Y repeats selection after one proc and both bolts may hit the original enemy", () => {
    const source = caster(0, { id: "uniequip_003_logos", level: 3 });
    const victim = target(source.state, [3, 1]);
    const power = resolveAttack(victim.state, source.ref.get(victim.state));
    const events = volley(victim.state, 43);
    assert.equal(events.length, 3);
    for (const event of events.slice(1)) near(event.amount, power * 0.65 + 150);
});

test("Delta uses the full arts working amount when protection limits real HP loss", () => {
    const source = caster(0, delta);
    const victim = target(source.state, [2, 1], {
        vitality: vitality(50),
        elemental: elemental(enemyBursts),
    });
    const state = arts(
        apply(victim.state, victim.ref, undead).state,
        source.ref,
        victim.ref,
        351.25,
    );
    near(hits(state).at(-1).amount, 49);
    near(state.events.find((e) => e.type === "ELEMENTAL_INJURY").amount, 40.1);
});

test("Delta checks recovery after the talent bolt itself crosses the necrosis threshold", () => {
    const source = caster(0, delta);
    const victim = target(source.state, [3, 1], { elemental: elemental(enemyBursts) });
    const power = resolveAttack(victim.state, source.ref.get(victim.state));
    const primed = ep.deal(victim.state, {
        source: null,
        target: victim.ref,
        nature: "DAMAGE",
        attackType: "NONE",
        applyWay: "NONE",
        parameters: { type: "NECROSIS", power: 900 },
    }).state;
    const state = advanceUntil(
        primed,
        (current) => hits(current).some((e) => e.damageType === "ELEMENTAL"),
        45,
    );
    const events = hits(state);
    assert.deepEqual(
        events.map((e) => e.damageType),
        ["ARTS", "ELEMENTAL"],
    );
    near(events[0].amount, power * 0.6 + 150);
    near(events[1].amount, power * 0.6);
    assert.ok(isSluggish(state, victim.ref));
});

test("S1 checks on the first active tick and leaves enemies exactly at the threshold alive", () => {
    const source = caster(0);
    const threshold = resolveAttack(source.state, source.ref.get(source.state)) * 3;
    const equal = target(source.state, [2, 1], { vitality: vitality(threshold) });
    const below = target(equal.state, [3, 1], { vitality: vitality(threshold - 1) });
    const charged = skills.modify(below.state, source.ref, 60, false).state;
    const state = advanceTo(charged, 12);
    assert.ok(equal.ref.get(state));
    assert.equal(below.ref.get(state), undefined);
});

test("S1 consumes a protected attempt without transferring or retrying until re-entry", () => {
    const source = caster(0);
    const first = target(source.state, [2, 1], { vitality: vitality(500) });
    const second = target(first.state, [3, 1]);
    const guard = apply(second.state, first.ref, undead);
    let state = apply(chargeAndRequest(guard.state, source.ref, 60), source.ref, disarm).state;
    state = advanceUntil(state, (s) => first.ref.get(s)?.vitality.health.hp === 1, 20);
    state = advanceTo(effects.remove(state, guard.value), 50);
    assert.equal(first.ref.get(state).vitality.health.hp, 1);
    assert.equal(second.ref.get(state).vitality.health.hp, 10000);
    state = step(units.update(state, first.ref, units.setPosition([8, 1])), []);
    state = advanceTo(units.update(state, first.ref, units.setPosition([2, 1])), 57);
    assert.equal(first.ref.get(state), undefined);
});

test("S1 transfers pre-kill HP from the fallen enemy and separately rolls evolution", () => {
    const source = caster(0);
    const first = target(source.state, [2, 1], { vitality: vitality(1500) });
    const second = target(first.state, [3, 1]);
    let state = apply(chargeAndRequest(second.state, source.ref, 60), source.ref, disarm).state;
    state = advanceUntil(state, (s) => first.ref.get(s) === undefined, 20);
    assert.deepEqual([...projectiles.all(state)][0].position, [2, 1]);
    const events = volley(state, 45);
    assert.equal(events.length, 2);
    near(events[0].amount, 1650);
    near(events[1].amount, resolveAttack(state, source.ref.get(state)) * 0.6 + 150);
});

function walker(state, position, taunt) {
    return target(
        state,
        position,
        {
            targetable: {
                category: "DEFAULT",
                hatred: "CREATION_ORDER",
                taunt: attribute(taunt),
                restrictions: [],
            },
            vitality: vitality(100000),
            locomotion: {
                speed: attribute(1),
                halfBodyWidth: 0,
                steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
            },
        },
        { locomotion: { mode: "WALK" } },
    );
}

function speed(state, host) {
    const unit = host.get(state);
    return resolveAttribute(unit.definition.locomotion.speed, unit.locomotion.speed, state, unit);
}

test("S2 holds aggro at fixed 15-tick intervals, caps at ten stacks and releases on interruption", () => {
    const source = caster(1, null, 1);
    const first = walker(source.state, [2, 1], 0);
    const power = resolveAttack(first.state, source.ref.get(first.state));
    let state = advanceTo(
        chargeAndRequest(apply(first.state, first.ref, sluggishImmunity).state, source.ref, 30),
        15,
    );
    near(
        resolveResistance(state, source.ref.get(state)),
        resolveResistance(first.state, source.ref.get(first.state)) + 70,
    );
    const other = walker(state, [3, 1], 1);
    state = advanceTo(other.state, 30);
    const second = hits(state)[0];
    assert.equal(second.targetUnitId, first.ref.id);
    near(second.amount, power * 1.05 + 150);
    state = advanceTo(state, 165);
    assert.equal(hits(state)[0].targetUnitId, first.ref.id);
    near(hits(state)[0].amount, power * 2.25 + 150);
    near(speed(state, first.ref), 0.4);
    state = apply(state, source.ref, disarm).state;
    near(speed(state, first.ref), 1);
});

test("S2 releases its previous lock on target change even after a refused stack", () => {
    const source = caster(1, null, 1);
    const first = walker(source.state, [2, 1], 1);
    const next = walker(first.state, [3, 1], 0);
    const locked = advanceTo(chargeAndRequest(next.state, source.ref, 30), 15);
    const denied = effects.setAdmissionRestriction(locked, first.ref, {
        id: "deny-renewal", group: null, value: { allows: () => false },
    });
    let state = advanceTo(denied, 30);
    near(speed(state, first.ref), 0.94);
    state = advanceTo(units.update(state, first.ref, units.setPosition([8, 1])), 45);
    near(speed(state, first.ref), 1);
    near(speed(state, next.ref), 0.94);
});

test("S3 fires at four enemies and rolls evolution separately for each cast target", () => {
    const source = caster(2, null, 1);
    let state = source.state;
    for (let i = 0; i < 5; i++) state = target(state, [3, 1]).state;
    const events = volley(chargeAndRequest(state, source.ref, 45), 50);
    assert.equal(events.length, 6);
    assert.equal(new Set(events.slice(0, 4).map((e) => e.targetUnitId)).size, 4);
    const power = resolveAttack(state, source.ref.get(state)) * 4;
    for (const event of events.slice(4)) near(event.amount, power * 0.6 + 150);
});

function shot(state, side, slowable, eliminatable) {
    const initial = projectiles.initialize(state, {
        definition: { id: "test/shot", eliminatable },
        side,
        position: [3, 1],
        state: {},
        ...(slowable ? { move: { contributions: [] } } : {}),
    });
    return {
        state: projectiles.add(initial.state, initial.value),
        ref: projectiles.ref(initial.value),
    };
}

function endS3(state, host) {
    return skills.finish(state, skills.ref(host.get(state).skill.activation));
}

test("S3 tracks hostile slowable shots and independently eliminates the eligible set on frame 10", () => {
    const source = caster(2);
    const slow = shot(source.state, "ENEMY", true, false);
    const clear = shot(slow.state, "ENEMY", false, true);
    const ally = shot(clear.state, "ALLY", true, true);
    let state = advanceTo(chargeAndRequest(ally.state, source.ref, 45), 7);
    near(projectiles.resolveMoveScale(slow.ref.get(state)), 0.05);
    near(projectiles.resolveMoveScale(ally.ref.get(state)), 1);
    state = step(projectiles.update(state, slow.ref, { position: [8, 1] }), []);
    near(projectiles.resolveMoveScale(slow.ref.get(state)), 1);
    state = step(projectiles.update(state, slow.ref, { position: [3, 1] }), []);
    state = advanceTo(endS3(state, source.ref), state.tick + 10);
    assert.ok(clear.ref.get(state));
    state = step(state, []);
    assert.equal(clear.ref.get(state), undefined);
    assert.ok(ally.ref.get(state));
    near(projectiles.resolveMoveScale(slow.ref.get(state)), 1);
});

test("disarm at S3 expiry prevents elimination and releases the speed contribution", () => {
    const source = caster(2);
    const enemy = shot(source.state, "ENEMY", true, true);
    let state = advanceTo(chargeAndRequest(enemy.state, source.ref, 45), 7);
    state = apply(state, source.ref, disarm).state;
    state = advanceTo(endS3(state, source.ref), 50);
    near(projectiles.resolveMoveScale(enemy.ref.get(state)), 1);
});
