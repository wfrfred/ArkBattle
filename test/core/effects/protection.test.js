// Contract: [effect](../../../docs/architecture/effect.md#10-标准效果库与候选范围).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../../helpers/battle.js";
import { attribute, vitality } from "../../helpers/attribute.js";
import { effectInitial } from "../../helpers/effect.js";
import { parameters } from "../../helpers/vitality.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as units from "../../../dist/core/unit/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import * as damage from "../../../dist/core/battle/resource/hp/damage/index.js";
import * as decrease from "../../../dist/core/battle/resource/hp/decrease.js";
import { applyAdjustment } from "../../../dist/core/battle/resource/hp/adjustment/index.js";
import { createRng } from "../../../dist/core/common/rng.js";
import { barrier, countShield, dodge, invincible, isInvincible, setBarrierAmount, shelter, shield } from "../../../dist/core/effects/protection.js";

function fixture() {
    const state = battle(Array.from({ length: 3 }, (_, index) => ({
        definition: {
            id: "actor",
            hooks: Hooks.empty(),
            vitality: vitality(1000),
            targetable: { category: "DEFAULT", taunt: attribute(0, -2, 2), restrictions: [] },
        },
        position: [index, 1], initial: {}, hooks: Hooks.empty(),
    })));
    return { state, source: units.ref(get(state, 0)), first: units.ref(get(state, 1)), second: units.ref(get(state, 2)) };
}

function hit(state, target, power = 100, type = "PHYSICAL", options = {}) {
    const { forbidden = [], nature = "DAMAGE" } = options;
    const request = {
        source: null, killer: null, target, attackType: "NORMAL", applyWay: "NONE", nature,
        hitRecovery: true, parameters: parameters(power, type),
    };
    return damage.applyDamage(request, damage.calculateDamage(state, request, null), {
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

test("standard invincibility is identified by the active standard definition, not a name or existing restriction", () => {
    const { state, first } = fixture();
    const other = effects.install(state, first, { id: invincible.id, group: null, initialize: () => ({}) }, effectInitial);
    assert.equal(isInvincible(other.state, first), false);
    const installed = effects.install(other.state, first, invincible, effectInitial);
    assert.equal(isInvincible(installed.state, first), true);
    const disabled = effects.setEnabled(installed.state, installed.value, false);
    assert.equal(isInvincible(disabled, first), false);
    assert.equal(isInvincible(effects.setEnabled(disabled, installed.value, true), first), true);
    assert.equal(isInvincible(effects.remove(installed.state, installed.value), first), false);
});

test("dodge samples eligible sources independently and honors cancellation, damage type, and lifecycle", () => {
    const { state, first } = fixture();
    const never = effects.install(state, first, dodge(0, ["PHYSICAL"]), effectInitial);
    const low = effects.install(never.state, first, dodge(0.01, ["PHYSICAL"]), effectInitial);
    const high = effects.install(low.state, first, dodge(0.1, ["PHYSICAL", "ARTS"]), effectInitial);
    const rng = createRng(state.execution.rngState);
    assert.equal(rng.chance(0.01), false);
    assert.equal(rng.chance(0.1), true);
    const dodged = hit(high.state, first);
    assert.equal(dodged.value.received.reason, "MISS");
    assert.equal(dodged.state.execution.rngState, rng.state());
    assert.equal(hp(dodged.state, first), 1000);

    const sure = effects.install(state, first, dodge(1, ["PHYSICAL", "ARTS"]), effectInitial);
    const following = effects.install(sure.state, first, dodge(1, ["PHYSICAL", "ARTS"]), effectInitial);
    const once = createRng(state.execution.rngState);
    once.chance(1);
    const simple = hit(following.state, first, 50, "ARTS");
    assert.equal(simple.value.received.reason, "MISS");
    assert.equal(simple.state.execution.rngState, once.state());
    assert.equal(hit(fixed(sure.state, first), first).value.received.reason, "MISS");
    const forbidden = hit(sure.state, first, 50, "PHYSICAL", { forbidden: ["MISS"] });
    assert.equal(forbidden.value.application.hpLoss, 50);
    assert.equal(forbidden.state.execution.rngState, once.state());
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

test("count shields consume only their own successful blocks, fixed damage is cancellable, and depleted shields are removed", () => {
    const { state, first } = fixture();
    const one = effects.install(state, first, countShield(1), effectInitial);
    const two = effects.install(one.state, first, countShield(2), effectInitial);
    const blocked = hit(fixed(two.state, first), first, 100, "TRUE");
    assert.equal(blocked.value.received.reason, "BLOCKED");
    assert.equal(one.value.get(blocked.state), undefined);
    assert.equal(two.value.get(blocked.state).state.charges, 2);
    const forbidden = hit(blocked.state, first, 100, "TRUE", { forbidden: ["BLOCKED"] });
    assert.equal(forbidden.value.received.type, "FIXED");
    assert.equal(forbidden.value.application.hpLoss, 100);
    assert.equal(two.value.get(forbidden.state).state.charges, 2);
    const loss = hit(forbidden.state, first, 20, "TRUE", { nature: "LOSS" });
    assert.equal(two.value.get(loss.state).state.charges, 2);
    const adjustment = applyAdjustment(loss.state, { source: null, killer: null, target: first, delta: -10 });
    assert.equal(two.value.get(adjustment.state).state.charges, 2);
    const block = hit(adjustment.state, first, 100, "ELEMENTAL");
    assert.equal(block.value.received.reason, "BLOCKED");
    assert.equal(two.value.get(block.state).state.charges, 1);
    const final = hit(block.state, first);
    assert.equal(final.value.received.reason, "BLOCKED");
    assert.equal(two.value.get(final.state), undefined);
    assert.equal(hit(final.state, first).value.application.hpLoss, 100);
});

test("source-owned shield inventory persists across target attachments and is consumed before nested damage", () => {
    const { state, source, first, second } = fixture();
    const inventory = effects.install(state, source, {
        id: "provider", group: null, initialize: () => ({ charges: 2 }),
    }, effectInitial);
    const provider = {
        reference: inventory.value,
        hasCharge: owner => owner.state.charges > 0,
        consume: (battle, reference) => effects.setState(battle, reference, { charges: reference.get(battle).state.charges - 1 }),
    };
    const initial = { ...effectInitial, source, scopes: [inventory.value] };
    const firstShield = effects.install(inventory.state, first, shield(provider), initial);
    const blocked = hit(firstShield.state, first);
    assert.equal(blocked.value.received.reason, "BLOCKED");
    assert.equal(inventory.value.get(blocked.state).state.charges, 1);
    const left = effects.remove(blocked.state, firstShield.value);
    const remaining = effects.install(left, second, shield(provider), initial);
    const nested = effects.install(remaining.state, first, shield(provider, battle => hit(battle, second).state), initial);
    const result = hit(nested.state, first);
    assert.equal(result.value.received.reason, "BLOCKED");
    assert.equal(inventory.value.get(result.state).state.charges, 0);
    assert.equal(hp(result.state, first), 1000);
    assert.equal(hp(result.state, second), 900);
    assert.equal(remaining.value.get(result.state).lifecycle, "ACTIVE");
    const departed = units.remove(result.state, source, { reason: "RETREAT" });
    assert.equal(inventory.value.get(departed), undefined);
    assert.equal(remaining.value.get(departed), undefined);
    assert.equal(nested.value.get(departed), undefined);
});

test("barriers absorb partially or cancel fully, obey block permissions, and retain fixed work values", () => {
    const { state, first } = fixture();
    const installed = effects.install(state, first, barrier(120), effectInitial);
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
    const loss = hit(full.state, first, 30, "TRUE", { nature: "LOSS" });
    assert.equal(installed.value.get(loss.state).state.amount, 80);
    const adjustment = applyAdjustment(full.state, { source: null, killer: null, target: first, delta: -10 });
    assert.equal(installed.value.get(adjustment.state).state.amount, 80);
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
    assert.equal(hit(high.state, first, 100, "PHYSICAL", { nature: "LOSS" }).value.application.hpLoss, 100);
    assert.equal(hit(fixed(high.state, first), first).value.application.hpLoss, 100);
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

test("an earlier successful dodge prevents subsequent shield and barrier consumption", () => {
    const { state, first } = fixture();
    const evading = effects.install(state, first, dodge(1, ["PHYSICAL"]), effectInitial);
    const shielded = effects.install(evading.state, first, countShield(1), effectInitial);
    const protectedByBarrier = effects.install(shielded.state, first, barrier(100), effectInitial);
    const result = hit(protectedByBarrier.state, first);
    assert.equal(result.value.received.reason, "MISS");
    assert.equal(shielded.value.get(result.state).state.charges, 1);
    assert.equal(protectedByBarrier.value.get(result.state).state.amount, 100);
});

test("standard protection constructors reject invalid configuration", () => {
    assert.throws(() => dodge(-0.1, ["PHYSICAL"]), RangeError);
    assert.throws(() => dodge(1.1, ["ARTS"]), RangeError);
    assert.throws(() => countShield(1.5), RangeError);
    assert.throws(() => countShield(0), RangeError);
    assert.throws(() => barrier(Infinity), RangeError);
    assert.throws(() => shelter(Number.NaN), RangeError);
});
