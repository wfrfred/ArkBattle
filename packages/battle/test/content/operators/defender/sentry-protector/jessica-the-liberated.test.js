// Contract: [涤火杰西卡](../../../../../../../docs/content/operators/defender/sentry-protector/jessica-the-liberated.md).
import { account, player } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve, tokenId } from "../../../../../dist/content/operators/defender/sentry-protector/jessica-the-liberated/parameters.js";
import * as jessica from "../../../../../dist/content/operators/defender/sentry-protector/jessica-the-liberated/unit.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { duration, install } from "../../../../../dist/core/effect/index.js";
import { isStunned, stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { allyUntargetable, camouflage } from "../../../../../dist/core/effects/visibility.js";
import { cancel, combatStarted } from "../../../../../dist/core/unit/capability/action/index.js";
import { removeHook, setHook, update } from "../../../../../dist/core/unit/index.js";
import { resolveAttack, setHitRateContribution, removeHitRateContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { advanceTo, advanceUntil, chargeAndRequest, deployOperator, near, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

const x = { id: "uniequip_002_jesca2", level: 3 };
const y = { id: "uniequip_003_jesca2", level: 3 };
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const defense = (state, ref) => resolveDefense(state, ref.get(state));
const released = state => state.events.some(e => e.type === "ACTION_RELEASED");

function setup(skillIndex, module) {
    const parameters = resolve({
        elite: 2, level: 90, potential: 1, trust: 100, skillIndex, skillLevel: 10, module,
    }, tables);
    const host = deployOperator(jessica, parameters, [2, 2], { rows: 5 });
    const shield = cards.all(host.initial, player(host.initial)).find(card => card.unitDefinition.id === tokenId);
    return { ...host, shield: shield.ref, cost: parameters.skill.sp.cost.default };
}

function deploy(state, card, tilePosition, direction = null) {
    const result = deployUnit(state, { card, tilePosition, direction, quote: null });
    assert.ok(result.value);
    return result;
}

function activate(state, host) {
    state = chargeAndRequest(state, host.ref, host.cost);
    return advanceUntil(state, s => host.ref.get(s).skill.activation !== null, 12);
}

function apply(state, ref, definition, ticks) {
    return install(state, ref, definition, {
        source: null, scopes: [], enabled: true, durable: false, resistable: false,
        expiration: duration(ticks),
    }).state;
}

test("Mobile Riot Shield turns Jessica, covering only her and the new rear tile until retreat", () => {
    const host = setup(1, y);
    assert.deepEqual(cards.positions(host.state, host.shield), [[2, 1], [1, 2], [3, 2], [2, 3]]);
    assert.deepEqual(cards.directions(host.state, host.shield, [1, 2]), [null]);
    const ally = { side: { value: "ALLY" }, vitality: vitality(100, { defense: attribute(100) }) };
    const rear = target(host.state, [3, 2], ally);
    const far = target(rear.state, [4, 2], ally);
    const base = defense(host.state, host.ref);
    const shield = deploy(apply(far.state, rear.ref, allyUntargetable, 30), host.shield, [1, 2]);
    const state = shield.state;
    assert.equal(account(state).slot.used, 1);
    assert.equal(account(host.state).dp.balance - account(state).dp.balance, 5);
    assert.equal(host.ref.get(state).occupancy.direction, "LEFT");
    assert.equal(host.ref.get(state).facing.direction, "LEFT");
    near(defense(state, host.ref), base * 1.15);
    near(defense(state, rear.ref), 115);
    near(defense(state, far.ref), 100);

    const after = retreat(state, shield.value);
    assert.equal(account(after).dp.balance - account(state).dp.balance, 2);
    assert.equal(host.ref.get(after).occupancy.direction, "RIGHT");
    assert.equal(host.ref.get(after).facing.direction, "RIGHT");
    near(defense(after, host.ref), base);
    near(defense(after, rear.ref), 100);
});

test("Owner departure recalls the shield and reentry reuses its UNIQUE card", () => {
    const host = setup(1, null);
    assert.equal(host.shield.get(host.initial).supply.stock, 1);
    assert.equal(cards.isInHand(host.initial, host.shield.get(host.initial)), false);
    const shield = deploy(host.state, host.shield, [2, 3]);
    let state = retreat(shield.state, host.ref);
    assert.equal(shield.value.get(state), undefined);
    assert.equal(cards.isInHand(state, host.shield.get(state)), false);
    assert.equal(host.shield.get(state).supply.cooldown, 900);
    state = advanceTo(state, state.tick + host.card.get(state).supply.cooldown);
    const next = deploy(state, host.card, [4, 2], "LEFT");
    assert.equal(cards.all(next.state, player(next.state)).filter(c => c.unitDefinition.id === tokenId).toArray().length, 1);
    const second = deploy(next.state, host.shield, [5, 2]);
    assert.equal(next.value.get(second.state).occupancy.direction, "RIGHT");
    assert.equal(next.value.get(retreat(second.state, second.value)).occupancy.direction, "LEFT");
});

test("S1 adds time to the existing X shield without restarting its timer and buffs later shields", () => {
    const host = setup(0, x);
    const first = deploy(host.state, host.shield, [3, 2]);
    assert.equal(hp(first.state, first.value), 3802 + 380);
    const charged = skills.modify(advanceTo(first.state, 100), host.ref, host.cost, false).state;
    let state = advanceUntil(charged, s => host.ref.get(s).skill.activation !== null, 12);
    near(defense(state, first.value), (755 + 79) * 1.7);
    state = advanceTo(state, 2699);
    assert.ok(first.value.get(state));
    state = advanceUntil(state, s => !first.value.get(s), 2);
    assert.equal(host.shield.get(state).supply.stock, 1);
    state = advanceTo(state, state.tick + host.shield.get(state).supply.cooldown);
    const second = deploy(state, host.shield, [2, 1]);
    near(defense(second.state, second.value), (755 + 79) * 1.7);
    state = advanceTo(second.state, second.state.tick + 1801);
    assert.ok(second.value.get(state));
});

test("Shield hits roll external SP and Y cooldown together, including while SP is locked", () => {
    const host = setup(1, y);
    const shield = deploy(host.state, host.shield, [3, 2]);
    const request = damage.createRequest({
        source: null, target: shield.value, applyWay: "NONE", attackHit: null, hitRecovery: false,
        parameters: { type: "TRUE", attack: { power: 1 } },
    });
    let state = damage.deal(shield.state, request).state;
    assert.equal(host.ref.get(state).skill.sp.value, 26);
    assert.equal(cards.supply.resolveCooldown(host.shield.get(state)), 29 * 30);

    state = damage.deal(damage.deal(state, request).state, request).state;
    assert.equal(host.ref.get(state).skill.sp.value, 27);
    assert.equal(cards.supply.resolveCooldown(host.shield.get(state)), 28 * 30);
    state = activate(state, host);
    for (let i = 0; i < 40; i++) state = damage.deal(state, request).state;
    assert.equal(host.ref.get(state).skill.sp.value, 0);
    state = retreat(state, shield.value);
    assert.equal(host.shield.get(state).supply.cooldown, 16 * 30);
    const second = deploy(advanceTo(state, state.tick + 16 * 30), host.shield, [3, 2]);
    state = retreat(second.state, second.value);
    assert.equal(host.shield.get(state).supply.cooldown, 30 * 30);
});

test("S2 uses the fixed 2-5 selector while Y extends ordinary shots to the third tile", () => {
    const host = setup(1, y);
    const far = target(host.state, [5, 2]);
    const normal = advanceUntil(far.state, s => hp(s, far.ref) < 10000, 18);
    const state = activate(normal, host);
    const idle = advanceTo(state, state.tick + 18);
    assert.equal(hp(idle, far.ref), hp(normal, far.ref));
    const wing = target(idle, [4, 3], { layer: { type: "AIR" } });
    advanceUntil(wing.state, s => hp(s, wing.ref) < 10000, 12);
});

test("S3 with a shield fires without a target to the fourth tile, with fixed blast radius and no ammo cost", () => {
    const host = setup(2, y);
    const shield = deploy(host.state, host.shield, [3, 2]);
    const inside = target(shield.state, [6, 3.6], { layer: { type: "AIR" } });
    const outside = target(inside.state, [6, 4]);
    let state = activate(outside.state, host);
    near(defense(state, shield.value), 755 * 2.7);
    const power = resolveAttack(state, host.ref.get(state));
    state = advanceUntil(state, s => isStunned(s, inside.ref), 30);
    near(10000 - hp(state, inside.ref), power * 2.5);
    assert.equal(hp(state, outside.ref), 10000);
    const active = host.ref.get(state).skill.activation;
    assert.equal(active.duration.remaining, 20);
    state = skills.operate(state, active.ref, "STOP").state;
    near(defense(state, shield.value), 755);
    assert.equal(host.ref.get(state).skill.activation, null);
});

test("Deploying during S3 waits out control, then contact detonates once and the blast includes camouflage", () => {
    const host = setup(2, null);
    const active = activate(host.state, host);
    const shield = deploy(apply(active, host.ref, stun, 12), host.shield, [2, 3]);
    const first = target(shield.state, [2, 3.5]);
    const edge = target(first.state, [3.7, 2.9]);
    const hidden = target(edge.state, [2, 2.35]);
    let state = apply(hidden.state, hidden.ref, camouflage, 60);
    state = advanceTo(state, state.tick + 10);
    assert.equal(hp(state, first.ref), 10000);
    state = advanceUntil(state, s => isStunned(s, first.ref), 14);
    assert.ok(isStunned(state, edge.ref));
    assert.ok(isStunned(state, hidden.ref));
    assert.equal(hp(state, first.ref), hp(state, hidden.ref));
    assert.equal(host.ref.get(state).skill.activation.duration.remaining, 20);
    state = advanceUntil(state, released, 60);
    assert.equal(host.ref.get(state).skill.activation.duration.remaining, 19);
});

test("An in-flight bomb keeps its missed attack roll across STOP and stuns the newly selected group", () => {
    const host = setup(2, null);
    const shield = deploy(host.state, host.shield, [3, 2]);
    const miss = update(shield.state, host.ref, setHitRateContribution("PHYSICAL", {
        id: "miss", group: null, value: [modifier({ finalScaler: 0 })],
    }));
    let state = advanceUntil(activate(miss, host), released, 3);
    state = skills.operate(state, host.ref.get(state).skill.activation.ref, "STOP").state;
    state = update(state, host.ref, removeHitRateContribution("PHYSICAL", "miss"));
    const ground = target(state, [5, 3]);
    const air = target(ground.state, [5, 1], { layer: { type: "AIR" } });
    state = advanceUntil(air.state, s => isStunned(s, ground.ref), 22);
    assert.ok(isStunned(state, air.ref));
    assert.equal(hp(state, ground.ref), 10000);
    assert.equal(hp(state, air.ref), 10000);
});

test("A bomb cancelled at cast start consumes its pending shot without spending regular ammo", () => {
    const host = setup(2, null);
    const shield = deploy(host.state, host.shield, [3, 2]);
    const state = update(shield.state, host.ref, setHook(combatStarted, {
        id: "cancel-first-attack", priority: 0,
        invoke(battle, { execution }) {
            return { state: cancel(battle, execution, "INTERRUPTED"), value: undefined };
        },
    }));
    const active = activate(state, host);
    assert.ok(active.events.some(e => e.type === "ACTION_CANCELLED"));
    const ready = update(active, host.ref, removeHook(combatStarted, "cancel-first-attack"));
    const enemy = target(ready, [4, 2]);
    const after = advanceUntil(enemy.state, released, 60);
    assert.equal(host.ref.get(after).skill.activation.duration.remaining, 19);
    assert.equal(isStunned(advanceTo(after, after.tick + 12), enemy.ref), false);
});

test("Interrupting the last released regular shot with a shield closes S3 before another bomb can start", () => {
    const host = setup(2, y);
    const active = activate(host.state, host);
    const remaining = skills.consume(active, host.ref.get(active).skill.activation.ref, 19).state;
    const enemy = target(remaining, [6, 2]);
    const state = advanceUntil(enemy.state, released, 6);
    assert.equal(host.ref.get(state).skill.activation.duration.remaining, 0);
    const shield = deploy(state, host.shield, [3, 2]);
    assert.equal(host.ref.get(shield.state).skill.activation, null);
    const after = advanceTo(shield.state, shield.state.tick + 30);
    assert.equal(isStunned(after, enemy.ref), false);
    near(10000 - hp(after, enemy.ref), resolveAttack(after, host.ref.get(after)));
});
