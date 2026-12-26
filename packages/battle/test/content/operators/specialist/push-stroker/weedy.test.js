// Contract: [温蒂与工程蓄水炮](../../../../../../../docs/content/operators/specialist/push-stroker/weedy.md).
import { account, player } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { isStunned } from "../../../../../dist/core/effects/abnormal/index.js";
import { resolveBaseInterval } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { setPosition, update } from "../../../../../dist/core/unit/index.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    near,
    target,
} from "../../../../helpers/scenario.js";
import { setup, deploy, movable, x, y, loss } from "./scenario.js";

test("S1 replaces the ordinary hit, stuns both targets and reduces off-axis push by two levels", () => {
    const h = setup(0);
    const close = movable(h.state, [2.2, 2.4]);
    const front = target(close.state, [3, 2]);
    const ready = modify(front.state, h.ref, 5, false).state;
    assert.equal(loss(advanceTo(ready, 14), front.ref), 0);
    const hit = advanceTo(ready, 15);
    for (const { ref } of [close, front]) {
        near(loss(hit, ref), 722 * 1.5);
        assert.ok(isStunned(hit, ref));
    }
    const [vx, vy] = close.ref.get(hit).shiftable.unbalance.velocity;
    near(vx, 2 / 30 / Math.sqrt(5));
    near(vy, 2 * vx);
    assert.equal(h.ref.get(hit).skill.sp.value, 0);
});

test("S2 starts after seven ticks and shoots one extended-range projectile with ground-only splash", () => {
    const h = setup(1);
    const main = movable(h.state, [5, 2]);
    const other = movable(main.state, [5, 2.8]);
    const flyer = target(other.state, [5, 2.3], { layer: { type: "AIR" } });
    const ready = modify(flyer.state, h.ref, 70, false).state;
    const opening = advanceTo(ready, 7);
    assert.equal(h.ref.get(opening).skill.activation, null);
    const mode = advanceTo(opening, 8);
    near(resolveBaseInterval(h.ref.get(mode)), 36 * 3.2);
    const fired = advanceTo(mode, 14);
    assert.ok(fired.events.some((e) => e.type === "ACTION_RELEASED"));
    assert.equal(loss(fired, main.ref), 0);
    const hit = advanceTo(fired, 23);
    for (const { ref } of [main, other]) {
        near(loss(hit, ref), 722 * 3);
        near(ref.get(hit).shiftable.unbalance.velocity[0], 4 / 30);
    }
    assert.equal(loss(hit, flyer.ref), 0);
    assert.equal(h.ref.get(hit).skill.activation.duration.type, "INFINITE");
});

test("E1 cannon costs five DP without a slot, attacks the nearest ground enemy, then expires without a refund", () => {
    const h = setup(0, null, { elite: 1, level: 60, skillLevel: 7 });
    const initial = h.cannon.get(h.initial);
    assert.equal(initial.supply.stock, h.parameters.cannon.stock);
    assert.equal(cards.isInHand(h.initial, initial), false);
    const c = deploy(h.state, h.cannon, [2, 3]);
    assert.equal(account(c.state).slot.used, 1);
    assert.equal(account(h.state).dp.balance - account(c.state).dp.balance, 5);
    assert.equal(cards.isInHand(c.state, h.cannon.get(c.state)), false);
    const far = target(c.state, [5, 3]);
    const air = target(far.state, [2.5, 3], { layer: { type: "AIR" } });
    const nearEnemy = movable(air.state, [3, 3]);
    const hit = advanceTo(nearEnemy.state, 5);
    near(loss(hit, nearEnemy.ref), 452);
    near(nearEnemy.ref.get(hit).shiftable.unbalance.velocity[0], 2 / 30);
    assert.equal(loss(hit, far.ref) + loss(hit, air.ref), 0);
    const expired = advanceTo(c.state, 450);
    assert.equal(c.ref.get(expired), undefined);
    assert.equal(account(expired).dp.balance, account(c.state).dp.balance);
    assert.equal(h.cannon.get(expired).supply.cooldown, 35 * 30);
});

test("PUS-Y recycles one cannon card on retreat and removes the active cannon with its owner", () => {
    const h = setup(2, y);
    const c = deploy(h.state, h.cannon, [2, 3]);
    const back = retreat(c.state, c.ref);
    assert.equal(account(back).dp.balance - account(c.state).dp.balance, 2);
    assert.equal(h.cannon.get(back).supply.cooldown, 27 * 30);
    const next = deploy(advanceTo(back, 27 * 30), h.cannon, [3, 2]);
    const empty = retreat(next.state, h.ref);
    assert.equal(next.ref.get(empty), undefined);
    assert.equal(cards.isInHand(empty, h.cannon.get(empty)), false);
    const again = deploy(
        advanceTo(empty, empty.tick + h.card.get(empty).supply.cooldown),
        h.card,
        [2, 2],
    );
    assert.equal(cards.isInHand(again.state, h.cannon.get(again.state)), true);
    assert.equal(cards.all(again.state, player(again.state)).toArray().length, 2);
});

test("PUS-X adjacent cannon boosts only its owner and pulses SP until removal", () => {
    const h = setup(1, x);
    const c = deploy(h.state, h.cannon, [2, 3]);
    const attack = (state) => resolveAttack(state, h.ref.get(state));
    near(attack(c.state), 794 * 1.2);
    const before = advanceTo(c.state, 60);
    assert.equal(h.ref.get(before).skill.sp.value, 2);
    const pulse = advanceTo(before, 61);
    assert.equal(h.ref.get(pulse).skill.sp.value, 3);
    const back = retreat(pulse, c.ref);
    near(attack(back), 794);
    assert.equal(h.ref.get(advanceTo(back, 121)).skill.sp.value, 5);
    const diagonal = deploy(h.state, h.cannon, [3, 3]);
    near(attack(diagonal.state), 794);
});

test("S3 can spend SP without a target and interrupt an adjacent cannon to fire with Weedy's ATK and its own direction and force", () => {
    const h = setup(2, x);
    const c = deploy(h.state, h.cannon, [2, 3], "UP");
    const enemy = movable(c.state, [2, 5], 4);
    const ready = advanceTo(enemy.state, 1);
    const cast = chargeAndRequest(ready, h.ref, 33);
    assert.equal(h.ref.get(cast).skill.sp.value, 0);
    assert.ok(c.ref.get(cast).skill.activation);
    const hit = advanceTo(cast, 20);
    near(loss(hit, enemy.ref), 794 * 1.2 * 3.5);
    near(enemy.ref.get(hit).shiftable.unbalance.velocity[1], 4 / 30);
    assert.equal(hit.events.find((e) => e.type === "DAMAGE").damageType, "ARTS");
    for (const tile of [
        [3, 3],
        [2, 4],
    ]) {
        const distant = deploy(h.state, h.cannon, tile);
        const solo = chargeAndRequest(distant.state, h.ref, 33);
        assert.equal(distant.ref.get(solo).skill.activation, null);
    }
});

test("Both S3 shells hit independently but refresh the first rupture without resetting its sample", () => {
    const h = setup(2);
    const c = deploy(h.state, h.cannon, [3, 2]);
    const enemy = target(c.state, [5, 2], { layer: { type: "AIR" } });
    const other = target(enemy.state, [5, 3]);
    const cast = chargeAndRequest(other.state, h.ref, 33);
    const first = advanceTo(cast, 21);
    const rupture = (s) =>
        forHost(s, enemy.ref)
            .filter((e) => e.definition.id === "weedy/rupture")
            .toArray();
    const [original] = rupture(first);
    assert.equal(original.source, c.ref);
    near(loss(first, enemy.ref), 722 * 3.5);
    const moved = update(first, enemy.ref, setPosition([4.75, 2]));
    const second = advanceUntil(moved, (s) => loss(s, enemy.ref) >= 722 * 7, 4);
    const extended = rupture(second);
    assert.equal(extended.length, 1);
    assert.equal(extended[0].ref, original.ref);
    assert.ok(extended[0].expiration.remaining > original.expiration.remaining);
    near(loss(second, other.ref), 722 * 7);
    const tick = advanceTo(second, 23);
    near(loss(tick, enemy.ref), 722 * 7 + 300);
    assert.equal(tick.events.find((e) => e.type === "DAMAGE").damageType, "TRUE");
    const done = advanceTo(retreat(tick, h.ref), 262);
    assert.equal(rupture(done).length, 0);
});

test("S3 holds its cast for a fleeing target and a launched shell still damages without pushing after retreat", () => {
    const h = setup(2);
    const enemy = movable(h.state, [6, 2]);
    const cast = chargeAndRequest(enemy.state, h.ref, 33);
    const fired = advanceTo(cast, 11);
    const gone = advanceTo(retreat(fired, h.ref), 26);
    near(loss(gone, enemy.ref), 722 * 3.5);
    assert.equal(enemy.ref.get(gone).shiftable.unbalance, null);
    const far = update(fired, enemy.ref, setPosition([9, 2]));
    const waiting = advanceTo(far, 36);
    assert.ok(h.ref.get(waiting).skill.activation);
    const finished = advanceUntil(waiting, (s) => h.ref.get(s).skill.activation === null, 6);
    assert.ok(loss(finished, enemy.ref) > 0);
});
