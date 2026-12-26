// Contract: [老鲤](../../../../../../../docs/content/operators/specialist/merchant/lee.md).
import { account, player } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { attribute } from "../../../../helpers/attribute.js";
import { effectInitial } from "../../../../helpers/effect.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    near,
    target,
} from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { acquire, release, relations } from "../../../../../dist/core/battle/blocking/index.js";
import { dp, retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as abnormal from "../../../../../dist/core/effects/abnormal/index.js";
import { camouflage, invisible } from "../../../../../dist/core/effects/visibility.js";
import { remove, setHook, update } from "../../../../../dist/core/unit/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import {
    resolveAttack,
    setAttackContribution,
} from "../../../../../dist/core/unit/capability/offense/index.js";
import { modify, request } from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { setup } from "./scenario.js";

const blockable = { volume: 1, restrictions: [] };
const hp = (battle, ref) => ref.get(battle).vitality.health.hp;
const hit = (state, target, source = null, type = "PHYSICAL") =>
    damage(state, { source, target, attackHit: null, parameters: parameters(800, type) });
const arts = (state) => state.events.filter((e) => e.type === "DAMAGE" && e.damageType === "ARTS");

test("Lee doubles the blocking speed swing only while one enemy is present, counting hidden enemies", () => {
    const { state, ref } = setup({ potential: 5, module: { id: "uniequip_003_lmlee", level: 3 } });
    const action = {
        speed: attribute(100),
        interval: attribute(30),
        engagementAttack: null,
        definitions: [],
    };
    const first = target(state, [2.2, 1], { blockable, action });
    let current = acquire(first.state, ref, first.ref);
    assert.equal(resolveSpeed(ref.get(current)), 142);
    assert.equal(resolveSpeed(first.ref.get(current)), 58);
    const second = target(current, [2, 1.2], { blockable, action });
    const hidden = effects.install(second.state, second.ref, invisible, effectInitial).state;
    current = step(hidden, []);
    assert.equal(resolveSpeed(ref.get(current)), 121);
    assert.equal(resolveSpeed(first.ref.get(current)), 79);
    current = update(
        current,
        ref,
        blocker.setCapacityContribution({
            id: "test/extra",
            group: null,
            value: [{ type: "ADD", value: 1 }],
        }),
    );
    current = acquire(current, ref, second.ref);
    assert.equal(resolveSpeed(second.ref.get(current)), 79);
    const ally = target(current, [2, 1.3], {
        side: { value: "ALLY" },
        blocker: ref.get(current).definition.blocker,
    });
    current = update(
        ally.state,
        ref,
        setHook(blocker.released, {
            id: "test/handoff",
            priority: 0,
            accepts: (_, { relation }) => relation.blocked === first.ref,
            invoke: (state) => ({ state: acquire(state, ally.ref, second.ref), value: undefined }),
        }),
    );
    current = release(current, relations(current, ref));
    assert.equal(second.ref.get(current).blockable.relation.blocker, ally.ref);
    for (const unit of [ref, first.ref, second.ref])
        assert.equal(resolveSpeed(unit.get(current)), 100);
});

test("Lee cannot borrow for a charm, even when the ordinary fee may take DP below zero", () => {
    const { state, ref } = setup();
    const debt = dp.setMinContribution(state, player(state), {
        id: "test/debt",
        group: null,
        value: modifier({ addition: -4 }),
    });
    const paid = advanceTo(dp.modify(debt, player(debt), 1 - account(state).dp.balance), 91);
    assert.equal(account(paid).dp.balance, -2);
    const stunned = effects.install(paid, ref, abnormal.stun, effectInitial).state;
    assert.ok(abnormal.isStunned(stunned, ref));
});

test("X3 buys one charm, pays the regular fee while holding it, and counters the freeze formed by cold", () => {
    const { state, ref } = setup({ module: { id: "uniequip_002_lmlee", level: 3 } });
    const paid = advanceTo(state, 181);
    assert.equal(account(paid).dp.balance, account(state).dp.balance - 6);
    const enemy = target(paid, [2.2, 1], { blockable });
    const blocked = acquire(enemy.state, ref, enemy.ref);
    const cold = abnormal.applyColdForAlly(blocked, ref, enemy.ref, 60);
    assert.ok(abnormal.isCold(cold, ref));
    assert.ok(!abnormal.isStunned(cold, enemy.ref));
    const countered = abnormal.applyColdForAlly(cold, ref, enemy.ref, 60);
    assert.ok(!abnormal.isFrozen(countered, ref));
    assert.equal(relations(countered, ref).length, 1);
    assert.ok(abnormal.isStunned(countered, enemy.ref));
    const next = effects.install(countered, ref, abnormal.stun, effectInitial).state;
    assert.ok(abnormal.isStunned(next, ref));
    const end = advanceTo(countered, 300);
    assert.ok(abnormal.isStunned(end, enemy.ref));
    assert.ok(!abnormal.isStunned(step(end, []), enemy.ref));
});

test("A countered control can start a second stun on end without reusing the same charm", () => {
    const { state, ref } = setup();
    const first = target(advanceTo(state, 91), [4, 1]);
    const next = target(first.state, [5, 1]);
    const chained = effects.composeEffect(
        {
            id: "test/chained-control",
            group: null,
            initialize: () => ({}),
            onEnd: (current, self) =>
                effects.install(current, self.ref.host, abnormal.stun, {
                    ...effectInitial,
                    source: next.ref,
                }).state,
        },
        [abnormal.frozenHolder],
    );
    const result = effects.install(next.state, ref, chained, {
        ...effectInitial,
        source: first.ref,
    }).state;
    assert.ok(!abnormal.isFrozen(result, ref));
    assert.ok(abnormal.isStunned(result, ref));
    assert.ok(abnormal.isStunned(result, first.ref));
    assert.ok(!abnormal.isStunned(result, next.ref));
});

test("A sourceless stun consumes the charm without ending a previous stun", () => {
    const { state, ref } = setup();
    const previous = effects.install(state, ref, abnormal.stun, effectInitial);
    const charged = advanceTo(previous.state, 91);
    const counter = effects.install(charged, ref, abnormal.stun, effectInitial);
    assert.ok(abnormal.isStunned(counter.state, ref));
    const clear = effects.remove(counter.state, previous.value);
    assert.ok(!abnormal.isStunned(clear, ref));
    assert.ok(
        abnormal.isStunned(effects.install(clear, ref, abnormal.stun, effectInitial).state, ref),
    );
});

test("S1 activates without a target or startup and only dodges Arts", () => {
    const { state, ref, parameters: p } = setup();
    const active = chargeAndRequest(state, ref, 7);
    near(resolveAttack(active, ref.get(active)), p.attributes.attack * 1.6);
    assert.equal(hit(active, ref).value.type, "APPLIED");
    assert.equal(hit(active, ref, null, "ARTS").value.received.reason, "MISS");
});

function marked() {
    const { state, ref, parameters: p } = setup({ skillIndex: 1 });
    const main = target(state, [2.2, 1], { blockable });
    const air = target(main.state, [2.5, 1.7], { layer: { type: "AIR" } });
    const current = advanceTo(chargeAndRequest(air.state, ref, 7), 11);
    return { state: current, ref, main: main.ref, air: air.ref, power: p.attributes.attack };
}

test("S2 requires ground, keeps passive speed, pays after ten ticks and marks the blocked target", () => {
    const { state, ref } = setup({ skillIndex: 1 });
    assert.equal(resolveSpeed(ref.get(state)), 130);
    const air = target(state, [3, 1], { layer: { type: "AIR" } });
    const charged = modify(air.state, ref, 7, false).state;
    assert.equal(request(charged, ref.get(charged).skill.ref).value, false);
    const preferred = target(charged, [3, 1]);
    const enemy = target(preferred.state, [2.2, 1], { blockable });
    const blocked = acquire(enemy.state, ref, enemy.ref);
    const opening = advanceTo(chargeAndRequest(blocked, ref, 0), 10);
    assert.equal(ref.get(opening).skill.sp.value, 7);
    assert.equal(resolveTaunt(opening, enemy.ref.get(opening)), 0);
    const paid = step(opening, []);
    assert.equal(resolveTaunt(paid, enemy.ref.get(paid)), 1);
    assert.equal(hp(paid, enemy.ref), 10000);
    assert.equal(ref.get(paid).skill.sp.value, 0);
    assert.equal(ref.get(paid).skill.activation, null);
    assert.equal(ref.get(advanceTo(paid, 41)).skill.sp.value, 1);
});

test("S2 counts cancelled hits but not HP loss and detonates at the next 0.1s check using live ATK", () => {
    const { state, ref, main, air, power } = marked();
    let current = effects.install(state, air, camouflage, effectInitial).state;
    current = update(
        current,
        ref,
        setAttackContribution({
            id: "test/attack",
            group: null,
            value: [modifier({ addition: 50 })],
        }),
    );
    const missed = { target: main, source: null, attackHit: "HIT_FAILED", parameters: parameters(1, "TRUE") };
    for (let i = 0; i < 29; i++) {
        current = damage(current, missed).state;
    }
    const loss = damage(current, { ...missed, attackHit: null, nature: "LOSS" });
    const checked = advanceTo(loss.state, 14);
    assert.equal(resolveTaunt(checked, main.get(checked)), 1);
    const before = advanceTo(damage(checked, missed).state, 16);
    assert.equal(hp(before, main), 9999);
    const blast = step(before, []);
    assert.equal(arts(blast).length, 2);
    for (const unit of [main, air]) near(hp(before, unit) - hp(blast, unit), (power + 50) * 9);
    assert.equal(resolveTaunt(blast, main.get(blast)), 0);
});

test("S2 detonates on either death or a blocked retreat, but clears on an unblocked retreat", () => {
    const { state, ref, main, air, power } = marked();
    assert.equal(relations(state, ref).length, 1);
    const unblocked = release(state, relations(state, ref));
    const gone = retreat(unblocked, ref);
    assert.equal(hp(gone, air), 10000);
    assert.equal(resolveTaunt(gone, main.get(gone)), 0);
    for (const result of [
        retreat(state, ref),
        remove(unblocked, ref, { reason: "DEATH", killer: null }),
        remove(state, main, { reason: "DEATH", killer: null }),
    ]) {
        near(hp(result, air), 10000 - power * 3);
    }
});

test("S2 recast detonates the previous mark and starts a fresh five-second count", () => {
    const { state, ref, main, air, power } = marked();
    const again = advanceTo(chargeAndRequest(state, ref, 7), 22);
    near(hp(again, air), 10000 - power * 3);
    assert.equal(resolveTaunt(again, main.get(again)), 1);
    const quiet = effects.install(again, ref, abnormal.disarm, effectInitial).state;
    const before = advanceTo(quiet, 171);
    assert.equal(resolveTaunt(before, main.get(before)), 1);
    const expired = step(before, []);
    near(hp(expired, air), 10000 - power * 6);
    assert.equal(resolveTaunt(expired, main.get(expired)), 0);
});

test("S3 pushes secondary targets at release and deals only one projectile hit nine ticks later", () => {
    const { state, ref, parameters: p } = setup({ skillIndex: 2 });
    const body = {
        locomotion: {
            speed: attribute(1),
            halfBodyWidth: 0.1,
            steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
        },
        shiftable: {
            massLevel: attribute(1),
            restrictions: [],
            body: {
                shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 },
                mass: 1,
                frictionFactor: 0,
            },
        },
    };
    const initial = { locomotion: { mode: "WALK" } };
    const main = target(state, [3, 1], body, initial);
    const other = target(main.state, [2, 2], body, initial);
    const opening = chargeAndRequest(other.state, ref, 7);
    const released = advanceUntil(
        opening,
        (b) => other.ref.get(b).shiftable.unbalance !== null,
        15,
    );
    assert.equal(main.ref.get(released).shiftable.unbalance, null);
    assert.ok(other.ref.get(released).shiftable.unbalance.velocity[1] > 0);
    assert.equal(resolveTaunt(released, ref.get(released)), 1);
    near(resolveDefense(released, ref.get(released)), p.attributes.defense * 1.5);
    const before = advanceTo(released, released.tick + 8);
    assert.equal(hp(before, main.ref), 10000);
    const after = step(before, []);
    near(hp(after, main.ref), 10000 - p.attributes.attack * 1.5);
    assert.equal(hp(after, other.ref), 10000);
});

test("S3 rolls physical and Arts dodge for distant or absent sources only", () => {
    const { state, ref } = setup({ skillIndex: 2 });
    const active = advanceTo(chargeAndRequest(state, ref, 7), 11);
    const close = target(active, [1, 2]);
    const far = target(close.state, [5, 1]);
    assert.equal(hit(far.state, ref, close.ref).value.type, "APPLIED");
    assert.equal(hit(far.state, ref, far.ref).value.received.reason, "MISS");
    assert.equal(hit(far.state, ref, null, "ARTS").value.received.reason, "MISS");
    assert.equal(hit(far.state, ref, far.ref, "TRUE").value.type, "APPLIED");
});
