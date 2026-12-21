// Contract: [Mudrock](../../../../../../docs/content/enemies/act11d0/mudrock.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { install, removeMatching } from "../../../../dist/core/effect/index.js";
import { hasImmunity, stunImmunity } from "../../../../dist/core/effects/abnormal/index.js";
import { barrier, isBarrier } from "../../../../dist/core/effects/protection/index.js";
import { cancelForUnit, hasExecution, resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { unbalance } from "../../../../dist/core/unit/capability/shifting/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

const spawn = (level = 0) =>
    spawnEnemy(battle(), "enemy_1511_mdrock", "WALK", { level, destination: null });
const hp = (state, unit) => unit.ref.get(state).vitality.health.hp;
const hit = (state, unit, type, power) => deal(state, createRequest({
    source: null, target: unit.ref, attackHit: null, applyWay: "NONE",
    parameters: { type, attack: { power }, penetration: { proportional: 1 } },
})).state;
const absorbed = state => state.events.filter(e => e.type === "BARRIER_ABSORBED").map(e => e.amount);

test("Mudrock charges on a blocked hit, keeps stacks across targets and caps at six through refresh", () => {
    const enemy = spawn();
    const guard = {
        side: { value: "ALLY" }, vitality: vitality(30000),
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    };
    const first = target(enemy.state, [1, 1], guard);
    const protectedGuard = install(first.state, first.ref, barrier(2000), {
        source: first.ref, scopes: [], expiration: { type: "INFINITE" },
        enabled: true, resistable: false, durable: false,
    });
    const strike = advanceTo(acquire(protectedGuard.state, first.ref, enemy.ref), 35);
    assert.deepEqual(absorbed(strike), [1280]);
    const next = target(remove(strike, first.ref, { reason: "RETREAT" }), [1, 1], guard);
    const state = acquire(next.state, next.ref, enemy.ref);
    const second = advanceTo(state, 125);
    assert.equal(hp(second, next), 30000 - 1760);
    const sixth = advanceTo(second, 485);
    const seventh = advanceTo(sixth, 585);
    assert.equal(hp(sixth, next) - hp(seventh, next), 3680);
});

test("only Arts spends Mudrock's three layers and depleting the last preserves her HP ratio", () => {
    const enemy = spawn();
    const holding = hit(enemy.state, enemy, "ARTS", 11001);
    assert.deepEqual(absorbed(holding), [5500, 5500, 1]);
    const pierced = hit(hit(holding, enemy, "PHYSICAL", 2000), enemy, "TRUE", 1000);
    assert.equal(hp(pierced, enemy), 64500);
    assert.equal(resolveSpeed(enemy.ref.get(pierced)), 150);
    const broken = hit(pierced, enemy, "ARTS", 5499);
    const purified = removeMatching(pierced, enemy.ref, isBarrier, "PURIFIED");
    for (const state of [broken, purified]) {
        assert.equal(hp(state, enemy), 43000);
        assert.equal(resolveSpeed(enemy.ref.get(state)), 100);
    }
});

test("level 1 RefreshShield replaces the remainder at release and protects only the cast", () => {
    const enemy = spawn(1);
    const remaining = hit(enemy.state, enemy, "ARTS", 20000);
    const immune = state => hasImmunity(state, enemy.ref, stunImmunity);
    const impulse = state => unbalance.applyImpulse(state, enemy.ref, [1, 0]).value;
    const casting = advanceTo(remaining, 451);
    assert.equal(immune(casting), true);
    assert.equal(impulse(casting), null);
    const interrupted = cancelForUnit(casting, enemy.ref, "INTERRUPTED");
    assert.equal(immune(interrupted), false);
    assert.notEqual(impulse(interrupted), null);
    assert.deepEqual(absorbed(hit(advanceTo(interrupted, 473), enemy, "ARTS", 2)), [1]);
    const windup = advanceTo(casting, 472);
    assert.deepEqual(absorbed(hit(windup, enemy, "ARTS", 2)), [1]);
    const refreshed = advanceTo(windup, 473);
    const overflow = hit(refreshed, enemy, "ARTS", 20002);
    assert.deepEqual(absorbed(overflow), [6667, 6667, 6667]);
    assert.equal(hp(overflow, enemy), 54999);
    const done = advanceTo(refreshed, 491);
    assert.equal(immune(done), false);
    assert.equal(immune(advanceTo(done, 941)), true);
});

test("Mudrock regenerates a broken shield without a target and never casts occupy without a tower", () => {
    const enemy = spawn();
    const bare = hit(enemy.state, enemy, "ARTS", 16500);
    const restored = advanceTo(bare, 533);
    assert.equal(hp(restored, enemy), 67500);
    assert.equal(hasExecution(advanceTo(restored, 1051), enemy.ref, null), false);
});
