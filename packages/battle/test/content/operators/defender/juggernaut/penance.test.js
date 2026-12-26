// Contract: [Penance](../../../../../../../docs/content/operators/defender/juggernaut/penance.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "../../../../../dist/content/operators/defender/juggernaut/penance/unit.js";
import { resolve } from "../../../../../dist/content/operators/defender/juggernaut/penance/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { isStunned } from "../../../../../dist/core/effects/abnormal/index.js";
import { barrier, isBarrier } from "../../../../../dist/core/effects/protection/index.js";
import { resolveBaseInterval } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack, setHitRateContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { setMaxHpContribution } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { setPosition, update } from "../../../../../dist/core/unit/index.js";
import { vitality } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, chargeAndActivate, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

function setup(skillIndex, overrides = {}) {
    const config = resolve({
        elite: 2, level: 90, potential: 1, trust: 100, skillIndex, skillLevel: 10, module: null, ...overrides,
    }, tables);
    const { state, ref: host } = placeOperator(battle(), create(config), [1, 1]);
    return { state, host, ...config.attributes };
}

const hp = (state, host) => host.get(state).vitality.health.hp;
const strike = (state, source, target, amount, overrides = {}) => damage(state, {
    source, target, parameters: parameters(amount, "TRUE"), attackHit: null, ...overrides,
}).state;
const pool = (state, host) => effects.forHost(state, host).find(isBarrier).state.amount;

test("Penance's counter kill replenishes her barrier before it absorbs the very same hit", () => {
    const { state, host, maxHp } = setup(2, { potential: 3, module: { id: "uniequip_002_judge", level: 3 } });
    const enemy = target(state, [3, 1], { vitality: vitality(1) });
    const hit = strike(enemy.state, enemy.ref, host, maxHp * 0.8);
    assert.equal(enemy.ref.get(hit), undefined);
    near(hp(hit, host), maxHp);
    near(pool(hit, host), 0.07 * maxHp);
    assert.equal(host.get(hit).skill.sp.value, 1);
});

test("Penance inherits a failed hit, ignores LOSS and counters the exact depletion hit but not an external barrier", () => {
    const { state, host, attack, maxHp } = setup(0, { potential: 5, module: { id: "uniequip_003_judge", level: 3 } });
    const enemy = target(state, [3, 1]);
    const miss = strike(enemy.state, enemy.ref, host, 100, { attackHit: "HIT_FAILED", applyWay: "RANGED" });
    assert.ok(miss.events.some(event => event.type === "DAMAGE" && event.target === enemy.ref && event.amount === 0));
    const loss = strike(miss, enemy.ref, host, 30, { nature: "LOSS" });
    near(hp(loss, host), maxHp - 30);
    near(hp(loss, enemy.ref), 10000);
    const broken = strike(loss, enemy.ref, host, 0.55 * maxHp);
    near(pool(broken, host), 0);
    near(hp(broken, enemy.ref), 10000 - attack * 1.08 * 0.61);

    const external = effects.install(broken, host, barrier(100), {
        source: null, scopes: [], enabled: true, resistable: false, durable: false, expiration: { type: "INFINITE" },
    });
    const next = strike(external.state, enemy.ref, host, 100);
    near(hp(next, enemy.ref), hp(broken, enemy.ref));
    near(hp(next, host), maxHp - 30);
});

test("Penance S1 consumes the remainder and only a full second charge stuns and scales both ordered hits", () => {
    const { state, host, attack } = setup(0);
    const enemy = target(state, [2, 1]);
    for (const [sp, release, scale] of [[5, 17, 1], [6, 9, 2]]) {
        const started = step(skills.modify(enemy.state, host, sp, false).state, []);
        assert.equal(host.get(started).skill.sp.value, 0);
        const before = advanceTo(started, release);
        near(hp(before, enemy.ref), 10000);
        const hit = step(before, []);
        assert.equal(isStunned(hit, enemy.ref), sp === 6);
        assert.deepEqual(hit.events.filter(event => event.type === "DAMAGE").map(event => [event.damageType, event.amount]),
            [["ARTS", 2 * attack * scale], ["PHYSICAL", attack * scale]]);
    }
});

test("Penance S1 refunds the discounted charge after the discount expires and her counter kills the target", () => {
    const { state, host } = setup(0);
    const enemy = target(state, [2, 1], { vitality: vitality(1) });
    const discounted = update(enemy.state, host, skills.setSpContribution("cost", {
        id: "discount", group: null, value: [modifier({ addition: -1 })],
    }));
    const started = step(skills.modify(discounted, host, 4, false).state, []);
    const expired = update(started, host, skills.removeSpContribution("cost", "discount"));
    const lost = strike(expired, enemy.ref, host, 100);
    assert.equal(enemy.ref.get(lost), undefined);
    const release = advanceTo(lost, 10);
    assert.equal(host.get(release).skill.activation, null);
    assert.equal(host.get(release).skill.sp.value, 2);
});

test("Penance S1 applies the charged stun even if both packets inherit the physical miss", () => {
    const { state, host } = setup(0);
    const enemy = target(state, [2, 1]);
    const blind = update(enemy.state, host, setHitRateContribution("PHYSICAL", {
        id: "test/blind", group: null, value: [modifier({ finalScaler: 0 })],
    }));
    const hit = advanceTo(skills.modify(blind, host, 6, false).state, 10);
    assert.ok(isStunned(hit, enemy.ref));
    near(hp(hit, enemy.ref), 10000);
});

test("Penance S2 shelters existing balance, pulses on the ground at 0.9s then every second and doubles new gains", () => {
    const { state, host, attack, maxHp } = setup(1);
    const front = target(state, [2, 1]);
    const corner = target(front.state, [-0.35, 2], { vitality: vitality(1) });
    const air = target(corner.state, [1, 2], { layer: { type: "AIR" } });
    const active = chargeAndActivate(update(air.state, host, setPosition([1.4, 1])), host, 10);
    const hit = strike(active.state, null, host, 100, { parameters: parameters(100, "ARTS") });
    near(pool(hit, host), maxHp * 0.5 - 36);
    const before = advanceTo(hit, 27);
    near(hp(before, front.ref), 10000);
    const first = step(before, []);
    assert.equal(corner.ref.get(first), undefined);
    near(pool(first, host), maxHp * 0.7 - 36);
    const next = advanceTo(first, 57);
    near(hp(next, front.ref), 10000 - attack * 1.4);
    const second = step(next, []);
    near(hp(second, front.ref), 10000 - attack * 2.8);
    near(hp(second, air.ref), 10000);
    const ended = skills.finish(second, active.value);
    const victim = target(ended, [2, 2], { vitality: vitality(1) });
    near(pool(strike(victim.state, host, victim.ref, 1), host), maxHp * 0.8 - 36);
});

test("Penance S3 grants and changes attack mode only after startup, leaving the capped pool after expiry", () => {
    const { state, host, attack, maxHp } = setup(2);
    const enemy = target(state, [2, 1]);
    const opening = advanceTo(chargeAndRequest(enemy.state, host, 20), 8);
    near(pool(opening, host), maxHp * 0.5);
    assert.equal(host.get(opening).skill.sp.value, 20);
    const active = step(opening, []);
    near(pool(active, host), maxHp * 1.8);
    assert.equal(host.get(active).skill.sp.value, 0);
    near(resolveAttack(active, host.get(active)), attack * 5);
    assert.equal(resolveBaseInterval(host.get(active)), 75);
    assert.equal(resolveTaunt(active, host.get(active)), 1);
    const before = advanceTo(active, 22);
    near(hp(before, enemy.ref), 10000);
    const hit = step(before, []);
    near(hp(hit, enemy.ref), 10000 - attack * 5);
    const ended = skills.finish(hit, host.get(hit).skill.activation.ref);
    near(resolveAttack(ended, host.get(ended)), attack);
    near(pool(ended, host), maxHp * 1.8);
    const second = advanceTo(chargeAndRequest(ended, host, 20), ended.tick + 9);
    near(pool(second, host), maxHp * 3);
    const reduced = update(second, host, setMaxHpContribution({
        id: "test/shrink", group: null, value: [modifier({ multiplier: -0.5 })],
    }));
    const victim = target(reduced, [3, 1], { vitality: vitality(1) });
    near(pool(strike(victim.state, host, victim.ref, 1), host), maxHp * 3);
});
