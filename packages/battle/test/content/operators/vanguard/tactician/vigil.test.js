// Contract: [Vigil](../../../../../../../docs/content/operators/vanguard/tactician/vigil.md).
import { account, player } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "../../../../../dist/core/battle/index.js";
import { blockerOf } from "../../../../../dist/core/battle/blocking/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { targetApplied } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { next } from "../../../../../dist/core/common/rng.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { setSpeedContribution } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { setHitRateContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import * as vigil from "../../../../../dist/content/operators/vanguard/tactician/vigil/unit.js";
import { resolve, tokenId } from "../../../../../dist/content/operators/vanguard/tactician/vigil/parameters.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { advanceTo, advanceUntil, chargeAndRequest, deployOperator, near, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { deploy } from "./scenario.js";

const blockable = { volume: 1, restrictions: [] };

function setup(skillIndex, config = {}, rngState = 7) {
    const p = resolve({ elite: 2, level: 90, potential: 1, trust: 100, skillLevel: 10, skillIndex, module: null, ...config }, tables);
    const { state, ref: owner } = deployOperator(vigil, p, [2, 1], { rngState });
    const card = cards.all(state, player(state)).find(c => c.unitDefinition.id === tokenId).ref;
    return { state, owner, card, p };
}

function capacity(state, wolf) {
    const unit = wolf.get(state);
    return resolveCapacity(unit.definition.blocker, unit.blocker);
}

function hit(state, wolf, power, type = "TRUE") {
    return damage(state, { source: null, target: wolf, attackHit: null, parameters: parameters(power, type) });
}

test("S1 requires a point, adds a shadow without delaying growth, refills a full pack and restarts growth on revival", () => {
    let { state, owner, card, p } = setup(0, { skillLevel: 1 });
    const balance = account(state).dp.balance;
    const withoutWolf = step(skills.modify(state, owner, p.skill.sp.cost.default, false).state, []);
    assert.equal(account(withoutWolf).dp.balance, balance);
    const placed = deploy(state, card, [3, 1]);
    const wolf = placed.value;
    const due = placed.state.tick + p.wolf.intervalTicks;
    assert.equal(capacity(placed.state, wolf), 2);
    state = advanceTo(placed.state, 60);
    state = step(skills.modify(state, owner, p.skill.sp.cost.default, false).state, []);
    assert.equal(capacity(state, wolf), 3);
    assert.equal(account(state).dp.balance, balance + 7);

    state = hit(advanceTo(state, 120), wolf, 300).state;
    state = step(skills.modify(state, owner, p.skill.sp.cost.default, false).state, []);
    assert.equal(wolf.get(state).vitality.health.hp, p.wolf.attributes.maxHp);
    state = hit(state, wolf, 100000).state;
    state = advanceTo(state, due);
    assert.equal(capacity(state, wolf), 2);
    state = step(state, []);
    assert.equal(capacity(state, wolf), 3);

    state = retreat(state, wolf);
    assert.equal(capacity(state, wolf), 0);
    assert.equal(card.get(state).supply.stock, 0);
    state = advanceTo(state, state.tick + 50);
    const next = state.tick + p.wolf.intervalTicks;
    state = step(skills.modify(state, owner, p.skill.sp.cost.default, false).state, []);
    assert.equal(capacity(state, wolf), 1);
    state = advanceTo(state, next);
    assert.equal(capacity(state, wolf), 1);
    assert.equal(capacity(step(state, []), wolf), 2);
});

test("TAC-X loses one shadow to lethal HP loss or overkill and grants independent physical dodge windows before the last defeat", () => {
    const { state, card, p } = setup(2, { module: { id: "uniequip_002_vigil", level: 3 } }, 1);
    const placed = deploy(state, card, [3, 1]);
    const wolf = placed.value;
    assert.equal(capacity(placed.state, wolf), 3);
    const missed = damage(placed.state, {
        source: null, target: wolf, attackHit: "HIT_FAILED", parameters: parameters(100000),
    });
    assert.equal(capacity(missed.state, wolf), 3);
    const first = damage(hit(missed.state, wolf, 900).state, {
        source: null, target: wolf, attackHit: null, parameters: parameters(1200, "ARTS"), nature: "LOSS", hitRecovery: false,
    });
    assert.equal(first.value.type, "CANCELLED");
    assert.equal(capacity(first.state, wolf), 2);
    assert.equal(wolf.get(first.state).vitality.health.hp, p.wolf.attributes.maxHp);
    const second = hit(advanceTo(first.state, 90), wolf, 100000);
    assert.equal(capacity(second.state, wolf), 1);
    const dodged = hit(second.state, wolf, 100000, "PHYSICAL");
    assert.equal(dodged.value.received.reason, "MISS");
    assert.equal(capacity(dodged.state, wolf), 1);
    const late = hit(advanceTo(second.state, 320), wolf, 100000, "PHYSICAL");
    assert.equal(capacity(late.state, wolf), 0);
    assert.equal(wolf.get(late.state).targetable.category, "DEVICE");
    assert.equal(capacity(advanceTo(late.state, late.state.tick + p.wolf.intervalTicks + 1), wolf), 1);
});

test("S2 waits for the wolf attack, heals at cast, boosts both hits and pays for the kill before rearming", () => {
    const { state, owner, card, p } = setup(1);
    const placed = deploy(state, card, [3, 1]);
    const wolf = placed.value;
    const balance = account(state).dp.balance;
    const waiting = advanceTo(hit(placed.state, wolf, 500).state, 240);
    assert.equal(account(waiting).dp.balance, balance + 2);
    assert.equal(wolf.get(waiting).vitality.health.hp, p.wolf.attributes.maxHp - 500);
    const enemy = target(waiting, [3, 1], { blockable, vitality: vitality(2150) });
    const killed = advanceUntil(enemy.state, s => !enemy.ref.get(s), 20);
    near(wolf.get(killed).vitality.health.hp, p.wolf.attributes.maxHp * 1.2 - 500);
    assert.equal(account(killed).dp.balance, balance + 3);
    const rearmed = advanceUntil(killed, s => owner.get(s).skill.activation !== null, 35);
    assert.equal(account(rearmed).dp.balance, balance + 5);
});

test("S3 checks blocking at impact, resolves Arts before physical hits, shares physical rolls and pays twelve pulses", () => {
    const { state: initial, owner, card, p } = setup(2);
    const placed = deploy(initial, card, [3, 1]);
    const wolf = placed.value;
    const hits = [];
    const enemy = target(placed.state, [3, 1], {
        blockable,
        hooks: Hooks.empty().set(targetApplied, {
            id: "observe-volley", priority: 0,
            invoke(state, { request, received }) {
                hits.push([request.source, request.applyWay, request.parameters.type, received.amount]);
                return { state, value: undefined };
            },
        }),
    });
    let state = enemy.state;
    for (const source of [owner, wolf]) {
        state = update(state, source, setHitRateContribution("PHYSICAL", {
            id: "half-hit", group: null, value: [modifier({ finalScaler: 0.5 })],
        }));
    }
    state = update(state, owner, setSpeedContribution({
        id: "slow", group: null, value: [modifier({ addition: -50 })],
    }));
    const seed = state.execution.rngState;
    const balance = account(state).dp.balance;
    state = chargeAndRequest(state, owner, p.skill.sp.cost.default);
    state = advanceUntil(state, s => projectiles.all(s).some(() => true), 10);
    assert.equal(state.tick, 4);
    assert.deepEqual(projectiles.all(state).map(item => item.definition.id).toArray().sort(),
        ["projectile_chr_vigil_s3_1", "projectile_chr_vigil_s3_2", "projectile_chr_vigil_s3_3"]);
    assert.equal(blockerOf(state, enemy.ref), wolf);
    const unblocked = retreat(state, wolf);
    assert.equal(blockerOf(unblocked, enemy.ref), undefined);
    advanceTo(unblocked, 22);
    assert.deepEqual(hits.splice(0), Array(3).fill([owner, "RANGED", "PHYSICAL", p.attributes.attack]));

    state = advanceTo(state, 22);
    assert.equal(state.execution.rngState, next(next(seed).state).state);
    assert.deepEqual(hits, [
        ...Array(3).fill([[owner, "RANGED", "ARTS", 406.5], [owner, "RANGED", "PHYSICAL", 813]]).flat(),
        ...Array(2).fill([wolf, "MELEE", "ARTS", 271]),
        ...Array(2).fill([wolf, "MELEE", "PHYSICAL", 371]),
    ]);
    state = advanceTo(state, 70);
    assert.equal(hits.length, 10);
    state = advanceUntil(state, s => !owner.get(s).skill.activation, 450);
    assert.equal(account(state).dp.balance, balance + 12);
});

test("TAC-Y uses current wolf blocking for penetration and keeps the owner's and wolf's theft separate", () => {
    const { state, owner, card, p } = setup(2, { module: { id: "uniequip_003_vigil", level: 3 } });
    const placed = deploy(state, card, [3, 1]);
    const wolf = placed.value;
    const enemy = target(placed.state, [3, 1], { blockable, vitality: vitality(10000, { defense: attribute(300) }) });
    const missed = damage(step(enemy.state, []), {
        source: owner, target: enemy.ref, attackHit: "HIT_FAILED", parameters: parameters(1000),
    });
    near(resolveDefense(missed.state, owner.get(missed.state)), p.attributes.defense);
    const result = advanceTo(missed.state, 22);
    const ownerHit = p.attributes.attack * 1.65 - (300 - 225);
    const wolfHit = p.wolf.attributes.attack - (280 - 225);
    near(enemy.ref.get(result).vitality.health.hp, 10000 - ownerHit - wolfHit * 2);
    near(resolveDefense(result, owner.get(result)), p.attributes.defense + 20);
    near(resolveDefense(result, wolf.get(result)), p.wolf.attributes.defense + 40);
    near(resolveDefense(result, enemy.ref.get(result)), 260);
});
