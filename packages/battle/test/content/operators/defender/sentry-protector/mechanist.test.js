// Contract: [Mechanist](../../../../../../../docs/content/operators/defender/sentry-protector/mechanist.md).
import { account, player } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "../../../../../dist/core/battle/index.js";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { replace } from "../../../../../dist/core/battle/deployment/deck/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { clear, forHost, install } from "../../../../../dist/core/effect/index.js";
import { isTrembling } from "../../../../../dist/core/effects/abnormal/index.js";
import { barrier, isBarrier } from "../../../../../dist/core/effects/protection/index.js";
import { camouflage } from "../../../../../dist/core/effects/visibility.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { setHook, setPosition, update } from "../../../../../dist/core/unit/index.js";
import { resolve, tokenId } from "../../../../../dist/content/operators/defender/sentry-protector/mechanist/parameters.js";
import * as mechanist from "../../../../../dist/content/operators/defender/sentry-protector/mechanist/unit.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { advanceTo, advanceUntil, chargeAndRequest, deployOperator, near, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { spawn } from "../../../../helpers/unit.js";
import { blockableTarget } from "./scenario.js";

function setup(skillIndex, configuration = {}, tile = [0, 1]) {
    const p = resolve({
        elite: 2, level: 90, potential: 1, trust: 100, skillLevel: 10, skillIndex, module: null,
        ...configuration,
    }, tables);
    const { initial, state, ref: owner, card } = deployOperator(mechanist, p, tile, { columns: 12 });
    const member = cards.all(initial, player(initial)).find(c => c.unitDefinition.id === tokenId).ref;
    return { initial, state, owner, card, member, p };
}

function deploy(state, card, tilePosition, direction = "RIGHT") {
    return cards.deploy(state, { card, tilePosition, direction, quote: null });
}

function start(state, owner) {
    state = chargeAndRequest(state, owner, 100);
    return advanceUntil(state, s => owner.get(s).skill.activation !== null, 10);
}

function hit(state, target, power, forbidden = []) {
    const request = damage.createRequest({
        source: null, target, applyWay: "NONE", attackHit: null,
        parameters: { type: "TRUE", attack: { power } },
    });
    return damage.apply(damage.output(damage.formula(state, request, null)), {
        exclude: [], forbidden: new Set(forbidden),
    }).state;
}

function pools(state, host) {
    return forHost(state, host).filter(isBarrier).map(effect => effect.state.amount).toArray();
}

function hp(state, host) {
    return host.get(state).vitality.health.hp;
}

function occupy(state, tile) {
    return spawn(state, {
        id: "occupant", hooks: Hooks.empty(), occupancy: { slot: "OCCUPANT" },
    }, tile, { occupancy: { tile, direction: null } }).state;
}

test("Structural Principle times out with independent supply and the same card follows its redeployed owner", () => {
    let { initial, state, owner, member, card, p } = setup(0, { module: { id: "uniequip_002_mcnist", level: 3 } });
    assert.equal(member.get(initial).supply.stock, 1);
    assert.equal(cards.isInHand(initial, member.get(initial)), false);
    const balance = account(state).dp.balance;
    state = deploy(state, member, [4, 1]);
    const [first] = member.get(state).units;
    assert.equal(account(state).slot.used, 1);
    state = advanceUntil(state, s => !first.get(s), p.token.durationTicks + 1);
    assert.equal(account(state).dp.balance, balance - 10);
    assert.equal(member.get(state).supply.cooldown, 1200);
    state = advanceTo(state, state.tick + 1200);
    state = deploy(state, member, [4, 1]);
    const [second] = member.get(state).units;
    state = retreat(state, owner);
    assert.equal(second.get(state), undefined);
    assert.equal(cards.isInHand(state, member.get(state)), false);
    state = advanceTo(state, state.tick + card.get(state).supply.cooldown);
    state = deploy(state, card, [0, 1]);
    assert.equal(cards.isInHand(state, member.get(state)), true);
    assert.equal(cards.all(state, player(state)).filter(c => c.unitDefinition.id === tokenId).toArray().length, 1);
});

test("Life Equation spends only permitted shields and blocks overflow ahead of an unrelated barrier", () => {
    let { state, owner, p } = setup(1, { potential: 5 });
    state = install(state, owner, barrier(500), effectInitial).state;
    const before = hp(state, owner);
    state = hit(state, owner, 100, ["BLOCKED"]);
    assert.deepEqual(pools(state, owner), [p.attributes.maxHp * 0.4, 500]);
    state = hit(state, owner, 2000);
    assert.equal(hp(state, owner), before - 100);
    assert.deepEqual(pools(state, owner), [500]);
});

test("S1 reselects before release, ignores passersby and samples five areas from a single round", () => {
    let { state, owner, p } = setup(0);
    const first = target(state, [1, 1]);
    state = step(skills.modify(first.state, owner, p.skill.sp.cost.default, false).state, []);
    state = update(state, first.ref, setPosition([8, 1]));
    const second = target(state, [2, 1]);
    state = advanceUntil(second.state, s => s.events.some(e => e.type === "ACTION_RELEASED"), 35);
    assert.equal(owner.get(state).skill.activation.duration.remaining, 2);
    const passer = target(state, [0.5, 1]);
    state = advanceUntil(passer.state, s => hp(s, second.ref) < 10000, 5);
    const late = target(state, [2, 2], { layer: { type: "AIR" } });
    state = install(late.state, late.ref, camouflage, effectInitial).state;
    state = advanceTo(state, state.tick + 38);
    const power = p.attributes.attack * p.skill.scale;
    near(hp(state, second.ref), 10000 - 5 * power);
    near(hp(state, late.ref), 10000 - 4 * power);
    assert.equal(hp(state, passer.ref), 10000);
    assert.equal(hp(state, first.ref), 10000);
});

test("S2 shares ammunition, protects only the broken host during reflection, and leaves both shields after STOP", () => {
    let { state, owner, member, p } = setup(1);
    state = deploy(start(state, owner), member, [6, 1]);
    const [token] = member.get(state).units;
    const enemy = target(state, [6, 2], {
        hooks: Hooks.empty().set(damage.targetApplied, {
            id: "reflect", priority: 0,
            invoke(current, { request }) {
                assert.equal(request.source, owner);
                assert.equal(request.attackHit, null);
                return { state: hit(hit(current, token, 500), owner, 50), value: undefined };
            },
        }),
    });
    state = hit(enemy.state, token, 1500);
    assert.equal(hp(state, token), 3500);
    near(hp(state, enemy.ref), 10000 - p.attributes.attack * 2.5 * 2);
    assert.equal(isTrembling(state, enemy.ref), true);
    assert.deepEqual(pools(state, token), [350]);
    near(pools(state, owner)[0], p.attributes.maxHp * 0.3 - 50);
    state = hit(state, owner, 2000);
    const active = owner.get(state).skill.activation;
    assert.equal(active.duration.remaining, 6);
    state = skills.operate(state, active.ref, "STOP").state;
    const remaining = hp(state, enemy.ref);
    state = hit(state, token, 1000);
    assert.equal(hp(state, token), 3500);
    assert.equal(hp(state, enemy.ref), remaining);
    assert.deepEqual(pools(state, token), []);
    assert.deepEqual(pools(state, owner), [p.attributes.maxHp * 0.1]);
});

test("S2 exact depletion reloads even on the last round, then a new activation replaces the remainder", () => {
    let { state, owner, member } = setup(1);
    state = deploy(state, member, [4, 1]);
    const [token] = member.get(state).units;
    state = start(state, owner);
    state = skills.consume(state, owner.get(state).skill.activation.ref, 7).state;
    state = update(state, owner, setHook(skills.ammoConsumed, {
        id: "damage-on-consumption", priority: 0,
        invoke: current => ({ state: hit(current, token, 100), value: undefined }),
    }));
    state = hit(state, token, 1400);
    assert.equal(hp(state, token), 3400);
    assert.equal(owner.get(state).skill.activation, null);
    assert.deepEqual(pools(state, token), [350]);
    state = hit(state, token, 100);
    assert.deepEqual(pools(state, token), [250]);
    state = start(state, owner);
    assert.deepEqual(pools(state, token), [350]);
});

test("S2 spends no ammunition on shooting or cleansing an intact shield", () => {
    let { state, owner, p } = setup(1, { elite: 1, level: 80, skillLevel: 7 });
    const enemy = target(state, [1, 1]);
    state = start(enemy.state, owner);
    state = advanceUntil(state, s => hp(s, enemy.ref) < 10000, 20);
    const remaining = hp(state, enemy.ref);
    near(remaining, 10000 - p.attributes.attack * (1 + p.skill.attack));
    state = clear(state, owner);
    const before = hp(state, owner);
    state = hit(state, owner, 400);
    assert.equal(hp(state, owner), before - 400);
    assert.equal(hp(state, enemy.ref), remaining);
    assert.equal(owner.get(state).skill.activation.duration.remaining, p.skill.ammo);
});

test("S3 rush detaches, pauses the card and lands behind an occupied impact tile with fresh HP and fading weaken", () => {
    let { state, owner, member, p } = setup(2);
    state = deploy(state, member, [8, 1], "LEFT");
    const [old] = member.get(state).units;
    state = hit(hit(state, old, 1200), old, 200);
    const enemy = target(state, [5, 1]);
    const air = target(enemy.state, [7, 1], { layer: { type: "AIR" } });
    const balance = account(state).dp.balance;
    state = start(air.state, owner);
    assert.equal(old.get(state), undefined);
    assert.equal(cards.isInHand(state, member.get(state)), false);
    const cooldown = member.get(state).supply.cooldown;
    state = advanceTo(occupy(state, [5, 1]), state.tick + 12);
    assert.equal(member.get(state).supply.cooldown, cooldown);
    assert.equal(hp(state, enemy.ref), 10000);
    assert.equal(member.get(state).units.length, 0);
    state = step(state, []);
    const [fresh] = member.get(state).units;
    assert.notEqual(fresh, old);
    assert.deepEqual(fresh.get(state).position, [6, 1]);
    assert.equal(fresh.get(state).occupancy.direction, "LEFT");
    assert.equal(account(state).dp.balance, balance);
    assert.equal(hp(state, fresh), 3500);
    assert.deepEqual(pools(state, fresh), [1050]);
    near(hp(state, enemy.ref), 10000 - p.attributes.attack * 3.8 * 3);
    assert.equal(hp(state, air.ref), 10000);
    near(resolveAttack(state, enemy.ref.get(state)), 5);
    state = advanceTo(state, state.tick + 30);
    near(resolveAttack(state, enemy.ref.get(state)), 5.25);
    assert.equal(fresh.get(retreat(state, owner)), undefined);
    state = retreat(state, fresh);
    near(resolveAttack(state, enemy.ref.get(state)), 10);
    assert.equal(cards.isInHand(state, member.get(state)), true);
});

test("S3 prioritizes Mechanist's own rear block over the regular cross target pool", () => {
    const { state, owner } = setup(2, {}, [2, 1]);
    const active = start(state, owner);
    const air = target(active, [4, 1], { layer: { type: "AIR" } });
    const rear = blockableTarget(active, [1.35, 1]);
    const engaged = acquire(rear.state, owner, rear.ref);
    const both = target(engaged, [4, 1], { layer: { type: "AIR" } });
    for (const [branch, expected] of [[air.state, [4, 1]], [engaged, [1, 1]], [both.state, [1, 1]]]) {
        const released = advanceUntil(branch, s => s.events.some(e =>
            e.type === "ACTION_RELEASED" && e.execution.host === owner), 16);
        const cross = projectiles.all(released).find(p => p.definition.id === "projectile_chr_mcnist_s3");
        assert.deepEqual(cross.position, expected);
    }
});

test("S3 late deployment waits before rushing and adds actual token blocks to cross targeting", () => {
    let { state, owner, member, p } = setup(2);
    state = deploy(start(state, owner), member, [3, 1]);
    const rush = projectiles.all(state).find(p => p.definition.id === "projectile_chr_mcnist_s3_token_right").ref;
    state = advanceTo(state, state.tick + 8);
    assert.deepEqual(rush.get(state).position, [3, 1]);
    assert.equal(cards.isInHand(state, member.get(state)), false);
    state = step(state, []);
    near(rush.get(state).position[0], 3 + 20 / 30);
    state = advanceTo(state, state.tick + 4);
    assert.equal(member.get(state).units.length, 0);
    state = step(state, []);
    assert.equal(rush.get(state), undefined);
    const [token] = member.get(state).units;
    assert.deepEqual(token.get(state).position, [7, 1]);
    const nearby = target(state, [7.2, 1]);
    state = advanceTo(nearby.state, state.tick + 20);
    assert.equal(owner.get(state).action.actions.get("mechanist/s3-attack").execution, null);
    const blocked = blockableTarget(state, [6.4, 1]);
    state = acquire(blocked.state, token, blocked.ref);
    state = advanceUntil(state, s => s.events.some(e => e.type === "ACTION_RELEASED" && e.execution.host === owner), 16);
    const [x, y] = blocked.ref.get(state).position.map(Math.round);
    state = update(state, blocked.ref, setPosition([10, 2]));
    const arm = target(state, [x - 2, y], { layer: { type: "AIR" } });
    const diagonal = target(arm.state, [x - 1, y + 1]);
    state = advanceTo(diagonal.state, state.tick + 23);
    assert.equal(hp(state, arm.ref), 10000);
    state = step(state, []);
    near(hp(state, arm.ref), 10000 - p.attributes.attack * 3.8 * p.skill.scale);
    assert.equal(hp(state, diagonal.ref), 10000);
    assert.equal(hp(state, blocked.ref), 10000);
});

test("S3 landing failure restores ordinary supply without reviving a token for a departed owner", () => {
    let { state, owner, member, card: operatorCard } = setup(2);
    state = deploy(start(state, owner), member, [9, 1]);
    const departed = retreat(state, owner);
    const ready = replace(departed, cards.supply.setCooldown(operatorCard.get(departed), 0));
    const redeployed = deploy(ready, operatorCard, [0, 1]);
    assert.equal(operatorCard.get(redeployed).units.length, 1);
    const denied = cards.setDeploymentRestriction(state, member, {
        id: "deny", group: null, value: { allows: () => false },
    });
    for (const tile of [[9, 1], [10, 1], [11, 1]]) state = occupy(state, tile);
    for (const branch of [departed, redeployed, denied, state]) {
        const final = advanceTo(branch, branch.tick + 12);
        const card = member.get(final);
        assert.equal(card.units.length, 0);
        assert.equal(card.supply.stock, 1);
        assert.ok(card.supply.cooldown < 1200);
        assert.equal(cards.resolveDeployment(card), cards.standardDeployment);
        assert.equal(cards.isInHand(final, card), branch !== departed);
    }
});

test("S3 recycles the landing when beforeDeploy withdraws the original owner", () => {
    let { state, owner, member } = setup(2);
    state = deploy(start(state, owner), member, [3, 1]);
    state = cards.setHook(state, member, cards.beforeDeploy, {
        id: "withdraw-owner", priority: -1,
        invoke: (current, _request, input) => ({ state: retreat(current, owner), value: input }),
    });
    state = advanceTo(state, state.tick + 14);
    assert.equal(owner.get(state), undefined);
    const card = member.get(state);
    assert.equal(card.units.length, 0);
    assert.equal(card.supply.stock, 1);
    assert.equal(card.supply.paused, false);
    assert.equal(cards.resolveDeployment(card), cards.standardDeployment);
    assert.equal(cards.isInHand(state, card), false);
    state = step(state, []);
    assert.equal(member.get(state).supply.cooldown, 1199);
});
