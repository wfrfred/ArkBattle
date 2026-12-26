// Contract: [烛煌](../../../../../../../docs/content/operators/caster/primal-caster/blaze-the-igniting-spark.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/caster/primal-caster/blaze-the-igniting-spark/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/primal-caster/blaze-the-igniting-spark/unit.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { isStunned, isSilenced, stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { isBarrier, isInvincible } from "../../../../../dist/core/effects/protection/index.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import {
    resolveAttack,
    setAttackContribution,
} from "../../../../../dist/core/unit/capability/offense/index.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { increaseHp } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { remove, update, setHook } from "../../../../../dist/core/unit/index.js";
import { resolve as resolveAttribute } from "../../../../../dist/core/unit/attribute.js";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { attribute, elemental, vitality } from "../../../../helpers/attribute.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";

const x = { id: "uniequip_002_blaze2", level: 3 };
const y = { id: "uniequip_003_blaze2", level: 3 };
const enemy = { elemental: elemental(enemyBursts), vitality: vitality(100000) };
function setup(skillIndex, module = null) {
    const p = resolve(
        { elite: 2, level: 90, potential: 1, trust: 100, skillIndex, skillLevel: 10, module },
        tables,
    );
    return { ...placeOperator(battle(), create(p), [2, 1]), p };
}
const hp = (s, h) => h.get(s).vitality.health.hp;
const hits = (s, h) => s.events.filter((e) => e.type === "DAMAGE" && e.target === h);
const armor = (s, h) => effects.forHost(s, h).find(isBarrier)?.state.amount;
const activation = (s, h) => h.get(s).skill.activation;
function hurt(s, h, power, type = "TRUE", source = null) {
    return damage.deal(
        s,
        damage.createRequest({
            source,
            target: h,
            attackHit: null,
            applyWay: "NONE",
            parameters: { type, attack: { power } },
        }),
    ).state;
}
function burn(s, t) {
    return ep.deal(s, {
        source: null,
        target: t,
        attackType: "NONE",
        applyWay: "NONE",
        nature: "DAMAGE",
        parameters: { type: "BURN", power: 1000 },
    }).state;
}
function capacity(s, h) {
    const u = h.get(s);
    return blocker.resolveCapacity(u.definition.blocker, u.blocker);
}
function speed(s, t) {
    const u = t.get(s);
    return resolveAttribute(u.definition.locomotion.speed, u.locomotion.speed, s, u);
}

test("PRI-X boosts the very first remote burn before its recovery damage and expires after ten seconds", () => {
    const { state, ref: h, p } = setup(1, x);
    const air = target(state, [7, 1], { ...enemy, layer: { type: "AIR" } });
    let s = burn(hurt(advanceTo(air.state, 4), h, 600), air.ref);
    near(hp(s, h), p.attributes.maxHp * 1.15 - 600);
    near(hits(s, air.ref).at(-1).amount, p.attributes.attack * 1.1 * 4.2 * 1.1);
    s = advanceTo(s, 304);
    near(resolveAttack(s, h.get(s)), p.attributes.attack * 1.1);
    s = advanceTo(s, 305);
    near(resolveAttack(s, h.get(s)), p.attributes.attack);
});

test("rekindle cleanses and interrupts, then PRI-Y retaliates before absorption and elemental HP bypasses the barrier", () => {
    const { state, ref: h, p } = setup(1, y);
    const enemyUnit = target(state, [7, 1], enemy);
    let s = advanceTo(chargeAndRequest(enemyUnit.state, h, p.skill.sp.cost.default), 12);
    s = effects.install(s, h, stun, {
        source: null,
        scopes: [],
        enabled: true,
        durable: false,
        resistable: true,
        expiration: effects.duration(150),
    }).state;
    s = hurt(s, h, 5000);
    assert.equal(hp(s, h), 1);
    assert.equal(activation(s, h), null);
    assert.equal(capacity(s, h), 0);
    assert.ok(isSilenced(s, h));
    assert.equal(isStunned(s, h), false);
    assert.ok(!effects.forHost(s, h).some((e) => e.definition === stun));
    assert.ok(isInvincible(advanceTo(s, 21), h));
    s = advanceTo(s, 22);
    assert.equal(isInvincible(s, h), false);
    s = advanceTo(s, 43);
    near(hp(s, h), 1 + (p.attributes.maxHp * 0.04 * 31) / 30);
    const before = hp(s, h);
    s = hurt(s, h, 400, "TRUE", enemyUnit.ref);
    near(hp(s, h), before);
    assert.equal(armor(s, h), 5600);
    near(100000 - hp(s, enemyUnit.ref), p.attributes.attack * 1.2);
    near(1000 - enemyUnit.ref.get(s).elemental.ep.BURN, p.attributes.attack * 1.2 * 0.3);
    s = hurt(s, h, 500, "ARTS");
    assert.ok(armor(s, h) < 5600);
    s = hurt(s, h, 5000, "ELEMENTAL");
    assert.equal(h.get(s), undefined);
});

test("a burn heals through rekindle, releases a local stun and PRI-Y SP, and the same unit can fall again", () => {
    const { state, ref: h, p } = setup(2, y);
    const close = target(state, [3, 1], { ...enemy, layer: { type: "AIR" } });
    const far = target(close.state, [7, 1], enemy);
    let s = advanceTo(
        hurt(advanceTo(chargeAndRequest(far.state, h, p.skill.sp.cost.default), 14), h, 5000),
        47,
    );
    s = increaseHp(s, h, p.attributes.maxHp * 0.9 - hp(s, h)).state;
    const sp = h.get(s).skill.sp.value;
    s = burn(s, far.ref);
    near(hp(s, h), p.attributes.maxHp);
    assert.ok(isInvincible(s, h));
    assert.ok(isStunned(s, close.ref));
    assert.equal(isStunned(s, far.ref), false);
    assert.equal(h.get(s).skill.sp.value, sp + 8);
    assert.equal(capacity(advanceTo(s, 71), h), 0);
    s = advanceTo(s, 72);
    assert.equal(capacity(s, h), 1);
    assert.equal(armor(s, h), undefined);
    assert.equal(isSilenced(s, h), false);
    s = hurt(s, h, 5000);
    assert.equal(hp(s, h), 1);
    assert.equal(armor(s, h), 6000);
    s = advanceTo(s, 222);
    assert.equal(isStunned(s, close.ref), false);
    s = advanceUntil(s, (current) => capacity(current, h) === 1, 650);
    near(hp(s, h), p.attributes.maxHp);
});

test("S1 chooses the highest maximum HP ally, keeps its source-free circle after retreat and pulses exactly twenty times", () => {
    const { state, ref: h, p } = setup(0, x);
    const ally = target(state, [3, 1], {
        side: { value: "ALLY" },
        profession: { base: "GUARD", sub: "LORD", extra: [] },
    });
    const air = target(ally.state, [4.58, 1], { ...enemy, layer: { type: "AIR" } });
    const far = target(air.state, [4.65, 1], enemy);
    let s = skills.modify(far.state, h, p.skill.sp.cost.default, false).state;
    for (const key of [damage.targetApplied, ep.targetApplied]) {
        s = update(
            s,
            air.ref,
            setHook(key, {
                id: "observe",
                priority: 0,
                invoke(s, { request }) {
                    assert.equal(request.source, null);
                    return { state: s, value: undefined };
                },
            }),
        );
    }
    s = remove(advanceTo(s, 15), h, { reason: "RETREAT" });
    const power = p.attributes.attack * 0.7;
    s = advanceTo(s, 44);
    assert.equal(hp(s, air.ref), 100000);
    s = advanceTo(s, 45);
    near(hits(s, air.ref)[0].amount, power);
    near(1000 - air.ref.get(s).elemental.ep.BURN, power * 0.3);
    for (let tick = 75; tick <= 615; tick += 30) {
        s = advanceTo(s, tick);
        near(hits(s, air.ref)[0].amount, power);
    }
    s = advanceTo(s, 645);
    assert.deepEqual(hits(s, air.ref), []);
    assert.equal(hp(s, far.ref), 100000);
});

test("S1 can refresh on self, retaining pulse phase and resampling attack", () => {
    const { state, ref: h, p } = setup(0);
    const victim = target(state, [3, 1], enemy);
    let s = advanceTo(skills.modify(victim.state, h, p.skill.sp.cost.default, false).state, 39);
    s = update(
        s,
        h,
        setAttackContribution({ id: "test", group: null, value: [modifier({ multiplier: 1 })] }),
    );
    s = advanceTo(skills.modify(s, h, p.skill.sp.cost.default, false).state, 45);
    near(hits(s, victim.ref)[0].amount, p.attributes.attack * 0.7);
    s = advanceTo(s, 75);
    near(hits(s, victim.ref)[0].amount, p.attributes.attack * 1.4);
    s = advanceTo(s, 645);
    assert.ok(
        hits(s, victim.ref).some((e) => Math.abs(e.amount - p.attributes.attack * 1.4) < 1e-6),
    );
});

test("S2 pays once per round and two shots on one tile create one immediate ground pulse and slow", () => {
    const { state, ref: h, p } = setup(1);
    const ground = target(
        state,
        [4, 1],
        {
            ...enemy,
            locomotion: {
                speed: attribute(1),
                halfBodyWidth: 0,
                steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 },
            },
        },
        { locomotion: { mode: "WALK" } },
    );
    const air = target(ground.state, [4, 1], { ...enemy, layer: { type: "AIR" } });
    let s = advanceTo(chargeAndRequest(air.state, h, p.skill.sp.cost.default), 11);
    near(hp(s, h), p.attributes.maxHp * 0.95);
    const attack = p.attributes.attack * 2.5;
    s = advanceTo(s, 25);
    near(hp(s, ground.ref), 100000 - attack * 1.35);
    near(hp(s, air.ref), 100000 - attack);
    near(1000 - ground.ref.get(s).elemental.ep.BURN, attack * 0.35 * 0.3);
    assert.equal(speed(s, ground.ref), 0.5);
    s = advanceTo(s, 55);
    near(hits(s, ground.ref)[0].amount, attack * 0.35);
    s = advanceTo(update(s, ground.ref, appear([5, 1])), 56);
    assert.equal(speed(s, ground.ref), 1);
    s = advanceTo(update(s, ground.ref, appear([4, 1])), 57);
    near(hits(s, ground.ref)[0].amount, attack * 0.35);
    assert.equal(speed(remove(s, h, { reason: "RETREAT" }), ground.ref), 1);
    s = skills.cancel(s, skills.ref(activation(s, h)), "INTERRUPTED");
    assert.equal(speed(s, ground.ref), 1);
    const after = ground.ref.get(s).elemental.ep.BURN;
    s = advanceTo(s, 87);
    near(ground.ref.get(s).elemental.ep.BURN, after);
});

test("lethal S2 round cost cancels the windup before any projectile or fire tile", () => {
    const { state, ref: h, p } = setup(1);
    const victim = target(hurt(state, h, p.attributes.maxHp - 10), [4, 1], enemy);
    let s = advanceTo(chargeAndRequest(victim.state, h, p.skill.sp.cost.default), 11);
    assert.equal(hp(s, h), 1);
    assert.equal(activation(s, h), null);
    s = advanceTo(s, 55);
    assert.equal(hp(s, victim.ref), 100000);
});

test("S2 keeps the abandoned tile until its 35 second duration ends", () => {
    const { state, ref: h, p } = setup(1);
    const victim = target(state, [4, 1], enemy);
    let s = advanceTo(chargeAndRequest(victim.state, h, p.skill.sp.cost.default), 25);
    s = advanceTo(update(s, victim.ref, appear([7, 1])), 1059);
    s = advanceTo(update(s, victim.ref, appear([4, 1])), 1060);
    near(hits(s, victim.ref)[0].amount, p.attributes.attack * 2.5 * 0.35);
    assert.notEqual(activation(s, h), null);
    s = advanceTo(s, 1061);
    assert.equal(activation(s, h), null);
    const ep = victim.ref.get(s).elemental.ep.BURN;
    s = advanceTo(s, 1091);
    near(victim.ref.get(s).elemental.ep.BURN, ep);
});

test("S3 follows its target for nine frames and checks burn separately before each arts hit", () => {
    const { state, ref: h, p } = setup(2);
    const main = target(state, [4, 1], enemy);
    let s = advanceTo(chargeAndRequest(main.state, h, p.skill.sp.cost.default), 13);
    const splash = target(s, [7, 1], { ...enemy, layer: { type: "AIR" } });
    const old = target(splash.state, [3, 1], enemy);
    s = update(old.state, main.ref, appear([6, 1]));
    s = burn(s, main.ref);
    assert.equal(activation(s, h).duration.remaining, 25);
    s = advanceTo(s, 21);
    assert.equal(hp(s, splash.ref), 100000);
    s = advanceTo(s, 22);
    assert.deepEqual(
        hits(s, main.ref).map((e) => e.damageType),
        ["ELEMENTAL", "ARTS"],
    );
    assert.deepEqual(
        hits(s, splash.ref).map((e) => e.damageType),
        ["ARTS"],
    );
    near(hits(s, main.ref)[0].amount, p.attributes.attack * 2.15 * 0.8);
    assert.equal(hp(s, old.ref), 100000);
});

test("S3 grants two rounds on a distant burn without counting replenishment and stops draining on manual end", () => {
    const { state, ref: h, p } = setup(2);
    const main = target(state, [4, 1], enemy);
    const far = target(main.state, [7, 1], enemy);
    let s = advanceTo(chargeAndRequest(far.state, h, p.skill.sp.cost.default), 42);
    near(hp(s, h), p.attributes.maxHp);
    s = advanceTo(s, 43);
    near(hp(s, h), p.attributes.maxHp * 0.97);
    assert.equal(activation(s, h).duration.remaining, 21);
    s = burn(s, far.ref);
    const active = activation(s, h);
    assert.equal(active.duration.remaining, 23);
    assert.equal(active.duration.replenished, 0);
    s = skills.operate(s, skills.ref(active), "STOP").state;
    assert.equal(activation(s, h), null);
    s = advanceTo(s, 49);
    near(hits(s, main.ref)[0].amount, p.attributes.attack * 2.15);
    s = advanceTo(s, 76);
    near(hp(s, h), p.attributes.maxHp);
});

test("the final S3 round exhausts the magazine on release and still explodes at full power", () => {
    const { state, ref: h, p } = setup(2);
    const victim = target(state, [4, 1], enemy);
    let s = advanceTo(chargeAndRequest(victim.state, h, p.skill.sp.cost.default), 228);
    assert.equal(activation(s, h).duration.remaining, 1);
    s = advanceTo(s, 229);
    assert.equal(activation(s, h), null);
    s = advanceTo(s, 238);
    near(hits(s, victim.ref)[0].amount, p.attributes.attack * 2.15);
    near(hp(s, victim.ref), 100000 - 25 * p.attributes.attack * 2.15);
});
