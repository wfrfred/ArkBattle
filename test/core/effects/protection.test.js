// Contract: [effect](../../../docs/architecture/effect.md#10-标准效果库与候选范围).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../../helpers/battle.js";
import { attribute, vitality, elemental } from "../../helpers/attribute.js";
import { effectInitial } from "../../helpers/effect.js";
import { parameters } from "../../helpers/vitality.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as units from "../../../dist/core/unit/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import * as damage from "../../../dist/core/battle/resource/hp/damage/index.js";
import * as epDamage from "../../../dist/core/battle/resource/ep/damage/index.js";
import * as decrease from "../../../dist/core/battle/resource/hp/decrease.js";
import { applyAdjustment } from "../../../dist/core/battle/resource/hp/adjustment/index.js";
import * as rng from "../../../dist/core/common/rng.js";
import { setMaxMinusHpRatio } from "../../../dist/core/unit/capability/vitality/index.js";
import { allyBursts } from "../../../dist/core/effects/elemental/index.js";
import { artsDamageEnhance, fragile } from "../../../dist/core/effects/damage.js";
import { barrier, damageBlockOnce, damageReduction, dodge, isBarrier, isUndead, setBarrierAmount, setShelterRatio, shelter, undead } from "../../../dist/core/effects/protection/index.js";

function fixture(overrides = {}, extraDefinition = {}) {
    const state = battle(Array.from({ length: 3 }, (_, index) => ({
        definition: {
            id: "actor",
            hooks: Hooks.empty(),
            vitality: vitality(1000, overrides),
            targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] },
            ...extraDefinition,
        },
        position: [index, 1], initial: {}, hooks: Hooks.empty(),
    })));
    return { state, source: units.ref(get(state, 0)), first: units.ref(get(state, 1)), second: units.ref(get(state, 2)) };
}

function hit(state, target, power = 100, type = "PHYSICAL", options = {}) {
    const { forbidden = [], nature = "DAMAGE", source = null, attackType = "NORMAL" } = options;
    const request = {
        source, killer: null, target, attackType, applyWay: "NONE", nature,
        attackHit: null, hitRecovery: true, parameters: parameters(power, type),
    };
    return damage.apply(damage.output(damage.formula(state, request, request.source)), {
        exclude: [], forbidden: new Set(forbidden),
    });
}

function fixed(state, host) {
    return units.update(state, host, units.setHook(decrease.receiving, {
        id: "fix", priority: 100,
        invoke: (state, _context, pending) => ({ state, value: decrease.fix(pending) }),
    }));
}

function hp(state, host) {
    return host.get(state).vitality.health.hp;
}

test("undead retains ordinary HP and debt capacity until the last effective source ends", () => {
    const { state, source, first, second } = fixture();
    const one = effects.install(state, first, undead, { ...effectInitial, source });
    const two = effects.install(one.state, first, undead, { ...effectInitial, source: second });
    assert.ok(isUndead(two.state, first));

    const lethal = hit(two.state, first, 1500, "TRUE");
    assert.equal(lethal.value.type, "APPLIED");
    assert.equal(lethal.value.received.amount, 1500);
    assert.equal(lethal.value.application.hpLoss, 999);
    assert.equal(hp(lethal.state, first), 1);

    const remaining = effects.remove(lethal.state, one.value);
    assert.ok(isUndead(remaining, first));
    const loss = hit(remaining, first, 40, "TRUE", { nature: "LOSS" });
    assert.equal(loss.value.type, "APPLIED");
    assert.equal(loss.value.application.hpLoss, 0);
    assert.equal(hp(loss.state, first), 1);
    const indebted = units.update(loss.state, first, setMaxMinusHpRatio(0.1));
    const adjusted = applyAdjustment(indebted, { source: null, killer: null, target: first, delta: -150 });
    assert.equal(adjusted.value.type, "APPLIED");
    assert.deepEqual(adjusted.value.application, {
        before: { hp: 1, minusHp: 0 },
        after: { hp: 1, minusHp: 99 },
    });

    const disabled = effects.setEnabled(adjusted.state, two.value, false);
    assert.equal(isUndead(disabled, first), false);
    const dead = hit(disabled, first, 10, "TRUE");
    assert.equal(first.get(dead.state), undefined);
    const retreat = units.remove(adjusted.state, first, { reason: "RETREAT" });
    assert.equal(first.get(retreat), undefined);
    assert.equal(two.value.get(retreat), undefined);
});

test("dodge samples eligible sources independently and honors cancellation, damage type, and lifecycle", () => {
    const { state, first } = fixture();
    const never = effects.install(state, first, dodge(0, ["PHYSICAL"]), effectInitial);
    const low = effects.install(never.state, first, dodge(0.01, ["PHYSICAL"]), effectInitial);
    const high = effects.install(low.state, first, dodge(0.1, ["PHYSICAL", "ARTS"]), effectInitial);
    const firstDraw = rng.chance(state.execution.rngState, 0.01);
    const secondDraw = rng.chance(firstDraw.state, 0.1);
    assert.equal(firstDraw.value, false);
    assert.equal(secondDraw.value, true);
    const dodged = hit(high.state, first);
    assert.equal(dodged.value.received.reason, "MISS");
    assert.equal(dodged.state.execution.rngState, secondDraw.state);
    assert.equal(hp(dodged.state, first), 1000);

    const sure = effects.install(state, first, dodge(1, ["PHYSICAL", "ARTS"]), effectInitial);
    const following = effects.install(sure.state, first, dodge(1, ["PHYSICAL", "ARTS"]), effectInitial);
    const once = rng.chance(state.execution.rngState, 1);
    const simple = hit(following.state, first, 50, "ARTS");
    assert.equal(simple.value.received.reason, "MISS");
    assert.equal(simple.state.execution.rngState, once.state);
    assert.equal(hit(fixed(sure.state, first), first).value.received.reason, "MISS");
    const forbidden = hit(sure.state, first, 50, "PHYSICAL", { forbidden: ["MISS"] });
    assert.equal(forbidden.value.application.hpLoss, 50);
    assert.equal(forbidden.state.execution.rngState, once.state);
    const trueDamage = hit(sure.state, first, 50, "TRUE");
    assert.equal(trueDamage.value.application.hpLoss, 50);
    assert.equal(trueDamage.state.execution.rngState, state.execution.rngState);
    const loss = hit(sure.state, first, 50, "PHYSICAL", { nature: "LOSS" });
    assert.equal(loss.value.application.hpLoss, 50);
    assert.equal(loss.state.execution.rngState, state.execution.rngState);
    const adjustment = applyAdjustment(sure.state, { source: null, killer: null, target: first, delta: -20 });
    assert.equal(hp(adjustment.state, first), 980);
    assert.equal(adjustment.state.execution.rngState, state.execution.rngState);
    const disabled = effects.setEnabled(sure.state, sure.value, false);
    assert.equal(hit(disabled, first).value.application.hpLoss, 100);
    assert.equal(hit(effects.setEnabled(disabled, sure.value, true), first).value.received.reason, "MISS");
    const removed = effects.remove(sure.state, sure.value);
    assert.equal(first.get(removed).hooks.get(decrease.receiving).length, 0);
});

test("dodge samples zero receiving work values but not rejected zero outputs or cancelled work values", () => {
    const { state, first } = fixture();
    const sheltered = effects.install(state, first, shelter(1, 100), effectInitial);
    const evading = effects.install(sheltered.state, first, dodge(1, ["PHYSICAL"]), effectInitial);
    const once = rng.chance(state.execution.rngState, 1);

    const missed = hit(evading.state, first);
    assert.equal(missed.value.type, "CANCELLED");
    assert.deepEqual(missed.value.received, { type: "CANCELLED", amount: 0, reason: "MISS" });
    assert.equal(missed.state.execution.rngState, once.state);
    assert.equal(hp(missed.state, first), 1000);

    const forbidden = hit(evading.state, first, 100, "PHYSICAL", { forbidden: ["MISS"] });
    assert.equal(forbidden.value.type, "APPLIED");
    assert.deepEqual(forbidden.value.received, { type: "NORMAL", amount: 0 });
    assert.equal(forbidden.value.application.hpLoss, 0);
    assert.equal(forbidden.state.execution.rngState, once.state);

    const cancelled = units.update(sheltered.state, first, units.setHook(decrease.receiving, {
        id: "cancel-zero", priority: 50,
        invoke: (state, context, pending) => ({
            state, value: decrease.cancel(pending, "BLOCKED", context.forbidden),
        }),
    }));
    const cancelledEvading = effects.install(cancelled, first, dodge(1, ["PHYSICAL"]), effectInitial);
    const blocked = hit(cancelledEvading.state, first);
    assert.deepEqual(blocked.value.received, { type: "CANCELLED", amount: 0, reason: "BLOCKED" });
    assert.equal(blocked.state.execution.rngState, state.execution.rngState);

    const rejected = hit(evading.state, first, 0);
    assert.equal(rejected.value.type, "REJECTED");
    assert.equal(rejected.state.execution.rngState, state.execution.rngState);

    const fixedZero = units.update(evading.state, first, units.setHook(decrease.receiving, {
        id: "fix-zero", priority: 50,
        invoke: (state, _context, pending) => ({ state, value: decrease.fix(pending) }),
    }));
    const fixedMiss = hit(fixedZero, first);
    assert.deepEqual(fixedMiss.value.received, missed.value.received);
    assert.equal(fixedMiss.state.execution.rngState, once.state);
});

test("barrier, shelter and fragile still skip nonpositive receiving work values", () => {
    const { state, first } = fixture();
    const reduced = units.update(state, first, units.setHook(decrease.receiving, {
        id: "reduce", priority: 100,
        invoke: (state, _context, pending) => ({ state, value: { ...pending, amount: -20 } }),
    }));
    const shield = effects.install(reduced, first, barrier(100), effectInitial);
    const sheltered = effects.install(shield.state, first, shelter(0.5), effectInitial);
    const exposed = effects.install(sheltered.state, first, fragile("GENERAL", 0.5), effectInitial);
    const observed = units.update(exposed.state, first, units.setHook(decrease.receiving, {
        id: "observe", priority: -100,
        invoke(state, _context, pending) {
            assert.deepEqual(pending, { type: "NORMAL", amount: -20 });
            return { state, value: pending };
        },
    }));
    const result = hit(observed, first);
    assert.equal(result.value.type, "APPLIED");
    assert.equal(result.value.application.hpLoss, 0);
    assert.equal(shield.value.get(result.state).state.amount, 100);

    const zero = effects.install(state, first, shelter(1, 100), effectInitial);
    const zeroShield = effects.install(zero.state, first, barrier(100), effectInitial);
    const blocked = hit(zeroShield.state, first);
    assert.equal(blocked.value.type, "APPLIED");
    assert.equal(zeroShield.value.get(blocked.state).state.amount, 100);
});

test("barriers absorb partially or cancel fully, obey block permissions, and retain fixed work values", () => {
    const { state, first } = fixture();
    const installed = effects.install(state, first, barrier(120), effectInitial);
    assert.ok(isBarrier(installed.value.get(installed.state)));
    const forbidden = hit(installed.state, first, 130, "PHYSICAL", { forbidden: ["BLOCKED"] });
    assert.equal(forbidden.value.application.hpLoss, 130);
    assert.equal(installed.value.get(forbidden.state).state.amount, 120);
    const full = hit(installed.state, first, 40);
    assert.equal(full.value.received.reason, "BLOCKED");
    assert.equal(installed.value.get(full.state).state.amount, 80);
    const equal = hit(full.state, first, 80);
    assert.equal(equal.value.received.reason, "BLOCKED");
    assert.equal(installed.value.get(equal.state), undefined);
    const partial = hit(full.state, first, 100);
    assert.equal(partial.value.application.hpLoss, 20);
    assert.equal(installed.value.get(partial.state), undefined);
    const fixedFull = hit(fixed(full.state, first), first, 80);
    assert.equal(fixedFull.value.received.reason, "BLOCKED");
    const fixedPartial = hit(fixed(full.state, first), first, 100);
    assert.equal(fixedPartial.value.received.type, "FIXED");
    assert.equal(fixedPartial.value.application.hpLoss, 100);
    assert.equal(installed.value.get(fixedPartial.state), undefined);
});

test("a typed barrier only spends its capacity on matching final HP damage", () => {
    const { state, first } = fixture();
    const shield = effects.install(state, first, barrier(120, true, 0, ["ARTS"]), effectInitial);
    const bypassed = hit(shield.state, first, 100, "PHYSICAL");
    assert.equal(bypassed.value.application.hpLoss, 100);
    assert.equal(shield.value.get(bypassed.state).state.amount, 120);

    const converted = units.update(bypassed.state, first, units.setHook(damage.targetFormula, {
        id: "arts-conversion", priority: 0,
        invoke: (state, _context, parameters) => ({ state, value: { ...parameters, type: "ARTS" } }),
    }));
    const blocked = hit(converted, first, 100, "PHYSICAL");
    assert.equal(blocked.value.received.reason, "BLOCKED");
    assert.equal(shield.value.get(blocked.state).state.amount, 20);
});

test("standard single-hit block consumes only the winning source on successful HP damage cancellation", () => {
    const { state, source, first, second } = fixture();
    const one = effects.install(state, first, damageBlockOnce(), { ...effectInitial, source });
    const two = effects.install(one.state, first, damageBlockOnce(10), { ...effectInitial, source: second });

    const forbidden = hit(two.state, first, 40, "PHYSICAL", { forbidden: ["BLOCKED"] });
    assert.equal(forbidden.value.application.hpLoss, 40);
    const loss = hit(forbidden.state, first, 20, "TRUE", { nature: "LOSS" });
    assert.equal(loss.value.application.hpLoss, 20);
    const adjusted = applyAdjustment(loss.state, { source: null, killer: null, target: first, delta: -10 });
    assert.equal(hp(adjusted.state, first), 930);

    const blocked = hit(fixed(adjusted.state, first), first, 100, "ELEMENTAL");
    assert.equal(blocked.value.received.reason, "BLOCKED");
    assert.equal(one.value.get(blocked.state), undefined);
    assert.equal(two.value.get(blocked.state).lifecycle, "ACTIVE");
    const again = hit(blocked.state, first, 100, "TRUE");
    assert.equal(again.value.received.reason, "BLOCKED");
    assert.equal(two.value.get(again.state), undefined);
    assert.equal(hit(again.state, first).value.application.hpLoss, 100);
});

test("barrier amount can be updated by its owning program with persistent or ending depletion policy", () => {
    const { state, first } = fixture();
    const persistent = effects.install(state, first, barrier(50, false), effectInitial);
    const partial = hit(persistent.state, first, 60);
    assert.equal(partial.value.application.hpLoss, 10);
    assert.equal(persistent.value.get(partial.state).state.amount, 0);
    const restored = setBarrierAmount(partial.state, persistent.value, 20);
    assert.equal(hit(restored, first, 20).value.received.reason, "BLOCKED");
    const finite = effects.install(state, first, barrier(10), effectInitial);
    const expired = setBarrierAmount(finite.state, finite.value, 0);
    assert.equal(finite.value.get(expired), undefined);
    const zero = effects.install(state, first, barrier(0), effectInitial);
    assert.equal(zero.value.get(zero.state), undefined);
});

test("shelter competes by strength, preserves fixed and nonphysical/nonarts damage, and restores its original hook position", () => {
    const { state, first } = fixture();
    const low = effects.install(state, first, shelter(0.5), effectInitial);
    const high = effects.install(low.state, first, shelter(0.75), effectInitial);
    assert.equal(hit(high.state, first, 100, "ARTS").value.application.hpLoss, 25);
    assert.equal(hit(high.state, first, 100, "TRUE").value.application.hpLoss, 100);
    assert.equal(hit(high.state, first, 100, "ELEMENTAL").value.application.hpLoss, 100);
    assert.equal(hit(fixed(high.state, first), first).value.application.hpLoss, 100);
    const blocked = effects.install(high.state, first, damageBlockOnce(10), effectInitial);
    assert.deepEqual(hit(blocked.state, first).value.received, { type: "CANCELLED", amount: 100, reason: "BLOCKED" });
    const disabled = effects.setEnabled(high.state, high.value, false);
    assert.equal(hit(disabled, first).value.application.hpLoss, 100);
    const removed = effects.remove(high.state, high.value);
    assert.equal(hit(removed, first).value.application.hpLoss, 50);

    const protectedByBarrier = effects.install(low.state, first, barrier(60), effectInitial);
    const stronger = effects.install(protectedByBarrier.state, first, shelter(0.75), effectInitial);
    const strongest = hit(stronger.state, first);
    assert.equal(strongest.value.application.hpLoss, 10);
    const reverted = effects.remove(stronger.state, stronger.value);
    const nowBlocked = hit(reverted, first);
    assert.equal(nowBlocked.value.received.reason, "BLOCKED");
    assert.equal(protectedByBarrier.value.get(nowBlocked.state).state.amount, 10);
    const equal = effects.install(protectedByBarrier.state, first, shelter(0.5), effectInitial);
    assert.equal(hit(equal.state, first).value.received.reason, "BLOCKED");
});

test("changing shelter strength immediately reselects the winner without resetting lifetime or receiving order", () => {
    const { state, first } = fixture();
    const a = effects.install(state, first, shelter(0.75, 0), { ...effectInitial, expiration: effects.duration(5) });
    const reduction = effects.install(a.state, first, damageReduction("PHYSICAL", 20, 0), effectInitial);
    const b = effects.install(reduction.state, first, shelter(0.5, 0), effectInitial);

    function check(current, ratio, winner, loss) {
        const instance = a.value.get(current);
        assert.equal(instance.ref, a.value);
        assert.equal(instance.expiration.remaining, 4);
        assert.equal(instance.groupPriority, ratio);
        assert.equal(instance.lifecycle, winner === a.value ? "ACTIVE" : "INACTIVE");
        assert.equal(b.value.get(current).lifecycle, winner === b.value ? "ACTIVE" : "INACTIVE");
        assert.equal(hit(current, first).value.application.hpLoss, loss);
    }

    const initial = effects.advance(b.state);
    check(initial, 0.75, a.value, 5);
    const tied = setShelterRatio(initial, a.value, 0.5);
    check(tied, 0.5, a.value, 30);
    const weaker = setShelterRatio(tied, a.value, 0.25);
    check(weaker, 0.25, b.value, 40);
    const stronger = setShelterRatio(weaker, a.value, 0.75);
    check(stronger, 0.75, a.value, 5);
});

test("shelter updates require a shelter and a finite ratio in [0, 1]", () => {
    const { state, first } = fixture();
    const installed = effects.install(state, first, shelter(0.5), effectInitial);
    for (const ratio of [-0.1, 1.1, NaN, Infinity]) {
        assert.throws(() => setShelterRatio(installed.state, installed.value, ratio), RangeError);
    }
    const none = setShelterRatio(installed.state, installed.value, 0);
    assert.equal(hit(none, first).value.application.hpLoss, 100);
    const full = setShelterRatio(none, installed.value, 1);
    assert.equal(hit(full, first).value.application.hpLoss, 0);
    const other = effects.install(state, first, damageReduction("PHYSICAL", 20), effectInitial);
    assert.throws(() => setShelterRatio(other.state, other.value, 0.5), TypeError);
});

test("fragile amplifies the receiving amount after physical and arts formulas, including ordinary true damage", () => {
    const { state, source, first, second } = fixture({ defense: attribute(80), resistance: attribute(20, 0, 100) });
    const installed = effects.install(state, first, fragile("GENERAL", 0.5), effectInitial);
    const modified = installed.state;
    assert.equal(hit(modified, first, 100, "PHYSICAL", { source }).value.application.hpLoss, 30);
    assert.equal(hit(modified, first, 100, "ARTS", { source }).value.application.hpLoss, 120);
    assert.equal(hit(modified, first, 100, "TRUE").value.application.hpLoss, 150);
    assert.equal(hit(modified, first, 100, "TRUE", { attackType: "BUFF", nature: "ENVIRONMENT" }).value.application.hpLoss, 150);
    assert.equal(hit(modified, second, 100, "TRUE").value.application.hpLoss, 100);
    assert.equal(hit(modified, first, 100, "ELEMENTAL").value.application.hpLoss, 100);
    assert.equal(hit(fixed(modified, first), first, 100, "TRUE").value.application.hpLoss, 100);
    const sheltered = effects.install(modified, first, shelter(0.5), effectInitial);
    assert.equal(hit(sheltered.state, first, 100, "ARTS").value.application.hpLoss, 60);
});

test("arts fragile competes only with its own kind and multiplies ordinary fragile", () => {
    const { state, first } = fixture({ resistance: attribute(20, 0, 100) });
    const ordinary = effects.install(state, first, fragile("GENERAL", 0.5), effectInitial);
    const weaker = effects.install(ordinary.state, first, fragile("ARTS", 0.25), effectInitial);
    const stronger = effects.install(weaker.state, first, fragile("ARTS", 0.5), effectInitial);
    assert.equal(hit(stronger.state, first, 100, "ARTS").value.application.hpLoss, 180);
    assert.equal(hit(stronger.state, first, 100, "PHYSICAL").value.application.hpLoss, 150);
    assert.equal(hit(effects.remove(stronger.state, stronger.value), first, 100, "ARTS").value.application.hpLoss, 150);
});

test("physical and elemental fragile each select their strongest source independently for HP damage only", () => {
    const { state, source, first, second } = fixture({}, { elemental: elemental(allyBursts) });
    const ordinary = effects.install(state, first, fragile("GENERAL", 0.5), effectInitial);
    const physicalLow = effects.install(ordinary.state, first, fragile("PHYSICAL", 0.25), { ...effectInitial, source });
    const physicalHigh = effects.install(physicalLow.state, first, fragile("PHYSICAL", 0.5), { ...effectInitial, source: second });
    const elementalLow = effects.install(physicalHigh.state, first, fragile("ELEMENTAL", 0.25), { ...effectInitial, source });
    const elementalHigh = effects.install(elementalLow.state, first, fragile("ELEMENTAL", 0.5), { ...effectInitial, source: second });
    const exposed = elementalHigh.state;

    assert.equal(hit(exposed, first, 100, "PHYSICAL").value.application.hpLoss, 225);
    assert.equal(hit(exposed, first, 100, "ELEMENTAL").value.application.hpLoss, 150);
    assert.equal(hit(exposed, first, 100, "ARTS").value.application.hpLoss, 150);
    const ep = { target: first, source, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", parameters: { type: "BURN", power: 100 } };
    assert.equal(epDamage.deal(exposed, ep).value.received.amount, 100);

    const weaker = effects.remove(effects.remove(exposed, physicalHigh.value), elementalHigh.value);
    assert.equal(hit(weaker, first, 100, "PHYSICAL").value.application.hpLoss, 187.5);
    assert.equal(hit(weaker, first, 100, "ELEMENTAL").value.application.hpLoss, 125);
});

test("fragile shares its strongest group across sources and reapplications, retaining each lifetime and hook position", () => {
    const { state, source, first, second } = fixture();
    const duration = (ticks, owner) => ({
        ...effectInitial,
        source: owner,
        expiration: { type: "DURATION", duration: ticks, remaining: ticks, rate: [] },
    });
    const low = effects.install(state, first, fragile("GENERAL", 0.5), duration(5, source));
    const shielded = effects.install(low.state, first, barrier(100), effectInitial);
    const high = effects.install(shielded.state, first, fragile("GENERAL", 1), duration(1, second));
    const renewed = effects.install(high.state, first, fragile("GENERAL", 0.5), duration(4, source));
    assert.notEqual(renewed.value, low.value);
    assert.equal(low.value.get(renewed.state).lifecycle, "INACTIVE");
    // High is later than the barrier, so only the remainder is amplified.
    assert.equal(hit(renewed.state, first, 200, "TRUE").value.application.hpLoss, 200);
    const disabled = effects.setEnabled(renewed.state, high.value, false);
    assert.equal(hit(disabled, first, 200, "TRUE").value.application.hpLoss, 100);
    const restored = effects.setEnabled(disabled, high.value, true);
    const expired = effects.advance(restored);
    assert.equal(high.value.get(expired), undefined);
    assert.equal(low.value.get(expired).lifecycle, "ACTIVE");
    assert.equal(low.value.get(expired).expiration.remaining, 4);
    assert.equal(renewed.value.get(expired).lifecycle, "INACTIVE");
    // On a tied ratio, the original winner retains its position before the barrier.
    assert.equal(hit(expired, first, 200, "TRUE").value.application.hpLoss, 200);
    assert.equal(hit(effects.remove(expired, low.value), first, 200, "TRUE").value.application.hpLoss, 150);
    const removed = effects.remove(effects.remove(expired, low.value), renewed.value);
    assert.equal(first.get(removed).hooks.get(decrease.receiving).length, 1);
    assert.equal(hit(removed, first, 200, "TRUE").value.application.hpLoss, 100);
});

test("damage reduction selects the strongest fixed amount per final HP damage type without cancelling", () => {
    const { state, source, first, second } = fixture({ defense: attribute(40) }, { elemental: elemental(allyBursts) });
    const low = effects.install(state, first, damageReduction("PHYSICAL", 10), { ...effectInitial, source });
    const high = effects.install(low.state, first, damageReduction("PHYSICAL", 20), { ...effectInitial, source: second });
    const elementalReduction = effects.install(high.state, first, damageReduction("ELEMENTAL", 15), effectInitial);
    const protectedState = elementalReduction.state;

    assert.equal(hit(protectedState, first).value.application.hpLoss, 40);
    assert.equal(hit(effects.remove(protectedState, high.value), first).value.application.hpLoss, 50);
    const zero = hit(protectedState, first, 40);
    assert.equal(zero.value.type, "APPLIED");
    assert.deepEqual(zero.value.received, { type: "NORMAL", amount: 0 });
    assert.equal(zero.value.application.hpLoss, 0);
    assert.equal(hit(fixed(protectedState, first), first).value.application.hpLoss, 60);

    const converted = units.update(protectedState, first, units.setHook(damage.targetFormula, {
        id: "elemental-conversion", priority: 0,
        invoke: (state, _context, parameters) => ({ state, value: { type: "ELEMENTAL", attack: parameters.attack } }),
    }));
    assert.equal(hit(converted, first).value.application.hpLoss, 85);
    const ep = { target: first, source, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", parameters: { type: "BURN", power: 100 } };
    assert.equal(epDamage.deal(protectedState, ep).value.received.amount, 100);
});

test("arts damage enhancement selects the strongest source output and stacks with receiving arts fragile", () => {
    const { state, source, first, second } = fixture({ resistance: attribute(20, 0, 100) });
    const low = effects.install(state, source, artsDamageEnhance(0.25), { ...effectInitial, source });
    const high = effects.install(low.state, source, artsDamageEnhance(0.5), { ...effectInitial, source: second });
    const exposed = effects.install(high.state, first, fragile("ARTS", 0.25), effectInitial);
    const converted = units.update(exposed.state, first, units.setHook(damage.targetFormula, {
        id: "arts-conversion", priority: 0,
        invoke: (state, _context, parameters) => ({ state, value: { ...parameters, type: "ARTS" } }),
    }));

    assert.equal(hit(converted, first, 100, "PHYSICAL", { source }).value.application.hpLoss, 150);
    const restored = effects.remove(converted, high.value);
    assert.equal(hit(restored, first, 100, "PHYSICAL", { source }).value.application.hpLoss, 125);
    assert.equal(hit(converted, first, 100, "PHYSICAL", { source: second }).value.application.hpLoss, 100);
    assert.equal(hit(converted, second, 100, "PHYSICAL", { source }).value.application.hpLoss, 100);
    assert.equal(hit(converted, first, 100, "PHYSICAL", { source, nature: "LOSS" }).value.application.hpLoss, 80);
    assert.equal(hit(fixed(converted, first), first, 100, "PHYSICAL", { source }).value.application.hpLoss, 120);
});

test("standard protection constructors reject invalid configuration", () => {
    assert.throws(() => dodge(-0.1, ["PHYSICAL"]), RangeError);
    assert.throws(() => dodge(1.1, ["ARTS"]), RangeError);
    assert.throws(() => barrier(Infinity), RangeError);
    assert.throws(() => shelter(Number.NaN), RangeError);
    assert.throws(() => fragile("GENERAL", -0.1), RangeError);
    assert.doesNotThrow(() => fragile("GENERAL", 2));
    assert.throws(() => damageReduction("ARTS", -1), RangeError);
    assert.throws(() => artsDamageEnhance(Infinity), RangeError);
});
