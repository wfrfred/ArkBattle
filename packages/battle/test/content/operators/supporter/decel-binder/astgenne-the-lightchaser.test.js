// Contract: [溯光星源](../../../../../../../docs/content/operators/supporter/decel-binder/astgenne-the-lightchaser.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndActivate,
    chargeAndRequest,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/supporter/decel-binder/astgenne-the-lightchaser/parameters.js";
import { create } from "../../../../../dist/content/operators/supporter/decel-binder/astgenne-the-lightchaser/unit.js";
import { slow } from "../../../../../dist/content/operators/supporter/decel-binder/action.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { isSluggish, sluggishImmunity } from "../../../../../dist/core/effects/abnormal/index.js";
import {
    resolveSpeed,
    resolveBaseInterval,
} from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import {
    setRestriction,
    removeRestriction,
} from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { update, setPosition, setHook } from "../../../../../dist/core/unit/index.js";

function setup(skillIndex, module = null) {
    const p = resolve(
        { elite: 2, level: 90, trust: 100, potential: 1, skillIndex, skillLevel: 10, module },
        tables,
    );
    return { ...placeOperator(battle(), create(p), [2, 1]), p };
}

const hp = (state, ref) => ref.get(state).vitality.health.hp;

function hit(state, source, target, type = "ARTS", power = 100, attackHit = null) {
    return damage.deal(
        state,
        damage.createRequest({
            source,
            target,
            applyWay: "NONE",
            attackHit,
            parameters: { type, attack: { power } },
        }),
    ).state;
}

test("S1 revisits the first recipient at full power and counts all three sluggish starts", () => {
    const host = setup(0);
    const first = target(host.state, [3, 1]);
    const second = target(first.state, [4.7, 1], { layer: { type: "AIR" } });
    const active = chargeAndActivate(second.state, host.ref, 30);
    const state = advanceUntil(active.state, (s) => hp(s, second.ref) < 10000, 30);
    const power = host.p.attributes.attack * 2;
    near(hp(state, first.ref), 10000 - 2 * power * 1.1);
    near(hp(state, second.ref), 10000 - power);
    assert.equal(resolveSpeed(host.ref.get(state)), 103);
});

test("DEC-Y3 counts only her own starts even when sluggish loses competition and grants attack once at cap", () => {
    const host = setup(0, { id: "uniequip_002_halo2", level: 3 });
    const enemy = target(host.state, [6, 1]);
    let state = effects.install(enemy.state, enemy.ref, sluggishImmunity, {
        source: null,
        scopes: [],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: false,
    }).state;
    state = slow(state, enemy.ref, enemy.ref, 30);
    for (let i = 0; i < 24; i++) state = slow(state, host.ref, enemy.ref, 30);
    assert.equal(isSluggish(state, enemy.ref), false);
    assert.equal(resolveSpeed(host.ref.get(state)), 124);
    near(resolveAttack(state, host.ref.get(state)), host.p.attributes.attack);
    state = slow(slow(state, host.ref, enemy.ref, 30), host.ref, enemy.ref, 30);
    assert.equal(resolveSpeed(host.ref.get(state)), 125);
    near(resolveAttack(state, host.ref.get(state)), host.p.attributes.attack * 1.12);
});

const locomotion = {
    speed: attribute(1),
    halfBodyWidth: 0.1,
    steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
};

function routed(state, position) {
    return target(
        state,
        position,
        { locomotion, route: { alwaysCheckCurrentPoint: true } },
        {
            locomotion: { mode: "WALK" },
            route: {
                offset: [0, 0],
                plan: {
                    startPosition: position,
                    checkpoints: [{ type: "WAIT", anchor: "ENTER", tick: 500, timer: null }],
                    destination: { type: "MOVE", position: [7, 1] },
                },
            },
        },
    );
}

test("S2 selects the longest routes and both independent hooks can pull the same nearby enemy", () => {
    const host = setup(1);
    const outside = routed(host.state, [4, 1]);
    const middle = target(
        outside.state,
        [3, 1],
        {
            locomotion,
            shiftable: {
                massLevel: attribute(1),
                restrictions: [],
                body: {
                    mass: 1,
                    frictionFactor: 0,
                    shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 },
                },
            },
        },
        { locomotion: { mode: "WALK" } },
    );
    const left = routed(middle.state, [3, 0]);
    const right = routed(left.state, [3, 2]);
    const charged = skills.modify(right.state, host.ref, 3, false).state;
    const primary = advanceUntil(charged, (s) => hp(s, left.ref) < 10000, 35);
    const power = host.p.attributes.attack * 1.45 * 1.1;
    near(hp(primary, left.ref), 10000 - power);
    near(hp(primary, right.ref), 10000 - power);
    near(hp(primary, middle.ref), 10000);
    const linked = advanceTo(primary, primary.tick + 1);
    near(hp(linked, middle.ref), 10000 - 2 * power);
    assert.equal(hp(linked, outside.ref), 10000);
    assert.equal(middle.ref.get(linked).shiftable.unbalance.pulls.size, 2);
    assert.equal(resolveSpeed(host.ref.get(linked)), 104);
    assert.ok(isSluggish(advanceTo(linked, linked.tick + 40), middle.ref));
});

test("DEC-X3 keeps analysis time through S3, resets it after exit and enhances only nearby allied Arts", () => {
    const host = setup(2, { id: "uniequip_003_halo2", level: 3 });
    const enemy = target(host.state, [3, 1], { vitality: vitality(100000) });
    const start = chargeAndRequest(advanceTo(enemy.state, 130), host.ref, 35);
    let state = advanceTo(start, 138);
    assert.equal(host.ref.get(state).skill.activation, null);
    state = advanceTo(state, 139);
    const activation = host.ref.get(state).skill.activation.ref;
    near(resolveBaseInterval(host.ref.get(state)), 36);
    function loss(state, type) {
        return hp(state, enemy.ref) - hp(hit(state, host.ref, enemy.ref, type), enemy.ref);
    }
    near(loss(state, "ARTS"), 100 * 1.12 * 1.1);
    state = advanceTo(state, 152);
    near(loss(state, "PHYSICAL"), 119);
    state = skills.finish(state, activation);
    state = advanceTo(state, 156);
    near(loss(state, "ARTS"), 100 * 1.12 * 1.19);
    state = advanceTo(update(state, enemy.ref, setPosition([6, 1])), 160);
    near(loss(state, "PHYSICAL"), 100);
    state = advanceTo(update(state, enemy.ref, setPosition([3, 1])), 164);
    near(loss(state, "PHYSICAL"), 110);
});

test("S3 shares another source's formula power before resistance, with independent reception and no recursion", () => {
    const host = setup(2);
    const a = target(host.state, [3, 1], {
        vitality: vitality(10000, { resistance: attribute(50) }),
    });
    const b = target(a.state, [4, 1], { vitality: vitality(10000, { resistance: attribute(50) }) });
    const ally = target(b.state, [1, 1], { side: { value: "ALLY" } });
    const cast = chargeAndRequest(ally.state, host.ref, 35);
    let state = advanceTo(cast, 10);
    state = update(
        state,
        a.ref,
        setHook(damage.targetFormula, {
            id: "test/flat",
            priority: 0,
            invoke: (state, _context, parameters) => ({
                state,
                value: { ...parameters, attack: { ...parameters.attack, addition: 150 } },
            }),
        }),
    );
    const missed = advanceTo(hit(state, ally.ref, a.ref, "ARTS", 500, "HIT_FAILED"), 12);
    near(hp(missed, a.ref), 10000);
    near(hp(missed, b.ref), 10000 - 81.25 * 1.1);
    state = hit(state, ally.ref, a.ref, "ARTS", 500);
    near(hp(state, a.ref), 10000 - 325 * 1.1);
    near(hp(state, b.ref), 10000);
    state = advanceTo(state, 14);
    near(hp(state, b.ref), 10000 - 81.25 * 1.1);
    near(hp(state, a.ref), 10000 - 325 * 1.1);
    state = skills.finish(state, host.ref.get(state).skill.activation.ref);
    state = advanceTo(hit(state, ally.ref, a.ref), 17);
    near(hp(state, b.ref), 10000 - 81.25 * 1.1);
});

test("S3 retains valid links, fills vacancies from the expanded range and attacks linked targets only", () => {
    const host = setup(2);
    const spare = target(host.state, [6, 1]);
    const a = target(spare.state, [3, 1]);
    const b = target(a.state, [5, 1]);
    let state = advanceTo(chargeAndRequest(b.state, host.ref, 35), 9);
    state = advanceTo(update(state, spare.ref, setPosition([4, 1])), 15);
    const attempt = advanceTo(hit(state, host.ref, spare.ref), 17);
    assert.equal(hp(attempt, a.ref), 10000);
    assert.equal(hp(attempt, b.ref), 10000);
    state = advanceTo(update(state, a.ref, setPosition([6, 1])), 42);
    near(hp(state, a.ref), 10000);
    const power = host.p.attributes.attack * 1.7 * 1.1;
    near(hp(state, b.ref), 10000 - power * 1.25);
    near(hp(state, spare.ref), 10000 - power * 1.25);
});

test("Analysis checks targetability on entry while DEC-X requires only enemy contact", () => {
    const host = setup(0, { id: "uniequip_003_halo2", level: 1 });
    const enemy = target(host.state, [3, 1]);
    const hidden = setRestriction({
        id: "test/hidden",
        group: null,
        value: { allows: () => false },
    });
    let state = advanceTo(update(enemy.state, enemy.ref, hidden), 3);
    near(skills.resolveRecoverySpeed(state, host.ref.get(state)), 1.2);
    const loss = (current) =>
        hp(current, enemy.ref) - hp(hit(current, host.ref, enemy.ref), enemy.ref);
    near(loss(state), 100);
    state = advanceTo(update(state, enemy.ref, removeRestriction("test/hidden")), 6);
    near(loss(state), 110);
    state = advanceTo(update(state, enemy.ref, hidden), 10);
    near(loss(state), 110);
});
