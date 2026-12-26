// Contract: [SilverAsh the Reignfrost](../../../../../../../docs/content/operators/vanguard/strategist/silverash-the-reignfrost.md).
import { account, battle, player } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceTo, advanceUntil, chargeAndRequest, near, target } from "../../../../helpers/scenario.js";
import { spawn } from "../../../../helpers/unit.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import * as deck from "../../../../../dist/core/battle/deployment/deck/index.js";
import { dp, retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { targetApplied } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { frozenForAlly, isFrozen, coldForEnemy } from "../../../../../dist/core/effects/abnormal/index.js";
import { isBarrier } from "../../../../../dist/core/effects/protection/index.js";
import { invisible, invisibleImmunity } from "../../../../../dist/core/effects/visibility.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { all as projectiles } from "../../../../../dist/core/projectile/index.js";
import * as units from "../../../../../dist/core/unit/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as offense from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import { ally, deploy, price, setup, squad } from "./scenario.js";

function enter(skill, allies, level = null) {
    const { state, owner, others, eye, parameters } = setup(skill, allies, level);
    const deployed = deploy(state, owner);
    return { state: deployed.state, host: deployed.value, owner, others, eye, parameters };
}

const initial = {
    source: null,
    scopes: [],
    enabled: true,
    resistable: false,
    durable: false,
    expiration: { type: "INFINITE" },
};
const active = (state, host, definition) =>
    effects.forHost(state, host).some((e) => e.definition === definition && e.lifecycle === "ACTIVE");
const marked = (state, host) =>
    effects
        .forHost(state, host)
        .some((e) => e.definition.id === "silverash-the-reignfrost/eye-mark" && e.lifecycle === "ACTIVE");

test("opening snapshots the eye's left side, including tied cards, and X3 applies to the next recycle", () => {
    const {
        state,
        owner,
        host,
        eye,
        others: [left, right],
    } = enter(1, [ally("left", 18), ally("right", 20)], 3);
    assert.equal(host.get(state).skill.sp.value, 13);
    assert.equal(price(state, left), price(state, eye));
    const one = deploy(state, left, [1, 0]);
    const two = deploy(one.state, right, [2, 0]);
    assert.equal(one.value.get(two.state).skill.sp.value, 4);
    assert.equal(two.value.get(two.state).skill.sp.value, 0);
    near(offense.resolveAttack(two.state, one.value.get(two.state)), 110);
    const order = account(two.state).deck.order;
    const removed = retreat(two.state, host);
    assert.deepEqual(account(removed).deck.order, order);
    assert.equal(cards.isListed(removed, eye.get(removed)), false);
    const recycled = retreat(removed, one.value);
    assert.equal(left.get(recycled).supply.cooldown, 90);
    const again = deploy(advanceTo(recycled, owner.get(recycled).supply.cooldown), owner);
    assert.ok(cards.isListed(again.state, eye.get(again.state)));
    const self = retreat(again.state, again.value);
    assert.equal(price(self, owner), Math.floor(cards.dp.resolveBaseCost(owner.get(self)) * 1.75));
    const last = deploy(self, left, [1, 0]);
    assert.equal(left.get(retreat(last.state, last.value)).supply.cooldown, 120);
});

test("Pioneer replaces the Kjerag bonus at the owner's 15 s threshold, including later recipients", () => {
    const {
        state,
        host,
        others: [a, b, c],
    } = enter(1, [ally("a", 4, ["kjerag"]), ally("b", 5, ["kjerag"]), ally("c", 6)]);
    const early = deploy(state, a, [1, 0]);
    const before = advanceTo(early.state, 449);
    assert.equal(vitality.resolveDefense(before, early.value.get(before)), 80);
    const freeze = effects.install(before, early.value, frozenForAlly, initial);
    assert.equal(isFrozen(freeze.state, early.value), false);
    const late = deploy(advanceTo(freeze.state, 450), b, [2, 0]);
    const other = deploy(late.state, c, [3, 0]);
    for (const unit of [early.value, late.value]) {
        assert.equal(vitality.resolveDefense(other.state, unit.get(other.state)), 160);
        assert.equal(vitality.resolveRecoverySpeed(other.state, unit.get(other.state)), 40);
    }
    assert.equal(vitality.resolveDefense(other.state, other.value.get(other.state)), 0);
    const gone = retreat(other.state, host);
    assert.equal(vitality.resolveDefense(gone, early.value.get(gone)), 0);
});

test("S1 prefers a farther guard, stacks discounts and transfers just one cast-time barrier", () => {
    const {
        state,
        host,
        eye,
        parameters,
        others: [guard, medic],
    } = enter(0, [ally("guard", 29), ally("medic", 17, [], { base: "MEDIC", sub: "PHYSICIAN" })]);
    const twice = advanceUntil(state, (s) => price(s, guard) === 19, 1200);
    assert.equal(price(twice, medic), 17);
    assert.equal(account(twice).dp.balance - account(state).dp.balance, 20);
    assert.deepEqual(cards.positions(twice, eye), []);
    const changed = units.update(
        twice,
        host,
        vitality.setMaxHpContribution({ id: "test/hp", group: null, value: [modifier({ addition: 500 })] }),
    );
    assert.ok(
        cards.queryUnit(changed, guard, (dummy, unit) =>
            effects.forHost(dummy, units.ref(unit)).some((effect) => isBarrier(effect) && effect.source === null),
        ),
    );
    const next = deploy(changed, guard, [1, 0]);
    const shields = effects.forHost(next.state, next.value).filter(isBarrier).toArray();
    assert.equal(shields.length, 1);
    assert.equal(shields[0].state.amount, parameters.attributes.maxHp / 2);
});

test("S2 sorts after a cast with no targets and hands off two isolated, live-ATK slashes", () => {
    const {
        state,
        host,
        others: [guard],
    } = enter(1, [ally("guard", 24)]);
    const first = chargeAndRequest(state, host, 34);
    assert.equal(price(first, guard), 13);
    const air = target(advanceTo(first, 45), [1, 0], { layer: { type: "AIR" } });
    const concealed = effects.install(air.state, air.ref, invisible, initial).state;
    const second = advanceTo(chargeAndRequest(concealed, host, 0), 90);
    assert.ok(air.ref.get(second).vitality.health.hp < 10000);
    assert.ok(active(second, air.ref, coldForEnemy));
    assert.ok(active(second, air.ref, invisibleImmunity));
    const entered = deploy(second, guard, [5, 1], "LEFT");
    const enemy = target(entered.state, [4, 1], {
        layer: { type: "AIR" },
        hooks: Hooks.empty().set(targetApplied, {
            id: "test/independent",
            priority: 0,
            invoke(state, { request }) {
                assert.equal(request.source, null);
                assert.equal(request.attackHit, null);
                return { state, value: undefined };
            },
        }),
    });
    const hidden = effects.install(enemy.state, enemy.ref, invisible, initial).state;
    const hit = advanceTo(hidden, 124);
    assert.equal(hit.events.find((e) => e.type === "DAMAGE")?.amount, 380);
    assert.ok(active(hit, enemy.ref, coldForEnemy));
    assert.ok(active(hit, enemy.ref, invisibleImmunity));
    const buff = units.update(
        hit,
        entered.value,
        offense.setAttackContribution({ id: "test/boost", group: null, value: [modifier({ addition: 100 })] }),
    );
    assert.equal(advanceTo(buff, 139).events.find((e) => e.type === "DAMAGE")?.amount, 760);
    const stopped = advanceTo(retreat(hit, entered.value), 139);
    assert.equal(
        stopped.events.some((e) => e.type === "DAMAGE"),
        false,
    );
});

function activate(state, host) {
    return advanceUntil(chargeAndRequest(state, host, 55), (s) => host.get(s).skill.activation !== null, 8);
}

test("S3 requires two candidates and no deck-wide cost conflict, then exchanges base prices once", () => {
    const {
        state,
        host,
        owner,
        others: [low, high],
    } = enter(2, [ally("low", 6), ally("high", 24)]);
    const unavailable = deploy(state, high, [1, 0]);
    const first = activate(unavailable.state, host);
    assert.equal(price(first, low), 6);
    const end = advanceTo(first, host.get(first).skill.activation.duration.endsAtTick + 1);
    assert.equal(account(end).dp.balance - account(unavailable.state).dp.balance, 33);
    const returned = retreat(end, unavailable.value);
    const override = cards.dp.setCostContribution(owner.get(returned), {
        id: "test/override",
        group: null,
        value: cards.dp.create({ cost: 8 }),
    });
    const blocked = activate(deck.replace(returned, override), host);
    assert.equal(price(blocked, low), 6);
    const ended = skills.finish(blocked, host.get(blocked).skill.activation.ref);
    const cleared = cards.dp.removeCostContribution(owner.get(ended), "test/override");
    const current = activate(deck.replace(ended, cleared), host);
    assert.equal(price(current, low), 24);
    assert.equal(price(current, high), 9);
    const paid = deploy(current, low, [1, 0]);
    assert.equal(price(paid.state, low), 6);
    assert.equal(price(paid.state, high), 9);
    const gone = retreat(retreat(paid.state, host), paid.value);
    const used = deploy(advanceTo(gone, gone.tick + 120), high, [1, 0]);
    assert.equal(used.value.get(used.state).deployable.cost, 9);
    const ready = advanceTo(retreat(used.state, used.value), gone.tick + owner.get(gone).supply.cooldown);
    const next = deploy(ready, owner);
    const again = activate(next.state, next.value);
    assert.equal(price(again, low), 9);
    assert.equal(price(again, high), 48);
    const markedOnce = deploy(again, low, [1, 0]);
    assert.ok(marked(markedOnce.state, markedOnce.value));
    const replacement = deploy(retreat(markedOnce.state, markedOnce.value), high, [2, 0]);
    assert.ok(marked(replacement.state, replacement.value));
});

test("two SilverAsh casts exchange prices independently and ending one preserves the other listener", () => {
    const { input } = squad(2, [ally("low", 6), ally("high", 24)]);
    const initial = battle([], { deployments: [{ ...input, id: "a" }, { ...input, id: "b" }] });
    const [a, b] = initial.deployments.keys();
    const [left, lowA] = cards.all(initial, a).map(cards.ref);
    const [right, lowB] = cards.all(initial, b).map(cards.ref);
    const eye = cards.all(initial, a).find((card) => card.owner?.reference === left);
    assert.equal(cards.isListed(initial, eye), false);
    const first = deploy(initial, left);
    const second = deploy(first.state, right, [0, 1]);
    const one = activate(second.state, first.value);
    assert.deepEqual([price(one, lowA), price(one, lowB)], [24, 6]);
    const both = activate(one, second.value);
    assert.equal(price(both, lowB), 24);
    const ended = skills.finish(both, first.value.get(both).skill.activation.ref);
    const placed = deploy(ended, lowB, [1, 1]);
    assert.ok(marked(placed.state, placed.value));
});

test("the first S3 mark can move over a support without paying or spawning, only on acceptance", () => {
    const {
        state,
        host,
        eye,
        others: [a, b, c],
    } = enter(2, [ally("a", 5), ally("b", 9), ally("c", 23)]);
    const supported = spawn(
        state,
        { id: "support", hooks: Hooks.empty(), occupancy: { slot: "SUPPORT" } },
        [2, 0],
        { occupancy: { tile: [2, 0], direction: null } },
    );
    const first = deploy(activate(supported.state, host), a, [1, 0]);
    assert.ok(marked(first.state, first.value));
    const second = deploy(first.state, b, [2, 0]);
    const request = { card: eye, tilePosition: [2, 0], direction: null, quote: null };
    assert.deepEqual(cards.positions(second.state, eye), [[2, 0]]);
    const ready = dp.modify(second.state, player(second.state), 19 - account(second.state).dp.balance);
    assert.equal(cards.canDeploy(dp.modify(ready, player(ready), -1), request), false);
    const immune = effects.setAdmissionRestriction(ready, second.value, {
        id: "test/deny",
        group: null,
        value: { allows: () => false },
    });
    assert.equal(cards.deploy(immune, request), immune);
    const moved = cards.deploy(ready, request);
    assert.equal(account(moved).dp.balance, 19);
    assert.equal(account(moved).history, account(ready).history);
    assert.equal(eye.get(moved).supply.cooldown, 450);
    assert.equal(marked(moved, first.value), false);
    assert.ok(marked(moved, second.value));
    assert.deepEqual(cards.positions(moved, eye), []);
    const third = deploy(retreat(moved, second.value), c, [3, 0]);
    assert.equal(marked(third.state, third.value), false);
    const refreshed = advanceTo(third.state, moved.tick + 450);
    const final = cards.deploy(refreshed, { ...request, tilePosition: [3, 0] });
    assert.ok(marked(final, third.value));
    const ended = skills.finish(final, host.get(final).skill.activation.ref);
    assert.equal(marked(ended, third.value), false);
    assert.deepEqual(cards.positions(advanceTo(ended, ended.tick + 450), eye), []);
});

test("S3 ally fires from its own facing on the owner's clock, sweeps once and leaves a reveal tail", () => {
    const {
        state,
        host,
        others: [a],
    } = enter(2, [ally("a", 5)]);
    const markedAlly = deploy(activate(state, host), a, [6, 2], "LEFT");
    const enemy = target(markedAlly.state, [4, 2], {
        hooks: Hooks.empty().set(targetApplied, {
            id: "test/owner",
            priority: 0,
            invoke(state, { request }) {
                assert.equal(request.source, host);
                return { state, value: undefined };
            },
        }),
    });
    const hidden = effects.install(enemy.state, enemy.ref, invisible, initial).state;
    const shot = advanceTo(hidden, hidden.tick + 1);
    assert.deepEqual(
        projectiles(shot)
            .toArray()
            .map((p) => p.position),
        [[6, 2]],
    );
    const boosted = units.update(
        shot,
        host,
        units.compose(
            offense.setAttackContribution({ id: "test/attack", group: null, value: [modifier({ addition: 50 })] }),
            actions.setSpeedContribution({ id: "test/speed", group: null, value: [modifier({ addition: 100 })] }),
        ),
    );
    const after = advanceTo(boosted, shot.tick + 9);
    const power = offense.resolveAttack(after, host.get(after));
    near(10000 - enemy.ref.get(after).vitality.health.hp, power * 2 * 1.3, 1);
    assert.ok(active(after, enemy.ref, invisibleImmunity));
    const next = advanceUntil(after, (s) => projectiles(s).some(() => true), 12);
    const stopped = skills.finish(next, host.get(next).skill.activation.ref);
    assert.ok(active(stopped, enemy.ref, invisibleImmunity));
    const expired = advanceTo(stopped, stopped.tick + 31);
    assert.equal(active(expired, enemy.ref, invisibleImmunity), false);
    assert.ok(active(expired, enemy.ref, invisible));
});
