// Contract: [Closure](../../../../../../../docs/content/operators/vanguard/tactician/closure.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "../../../../../dist/core/battle/index.js";
import { dp, redeploy, retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { blockerOf } from "../../../../../dist/core/battle/blocking/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { damageBlockOnce } from "../../../../../dist/core/effects/protection/index.js";
import { isSlowedDown } from "../../../../../dist/core/effects/abnormal/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { setRestriction } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { create, createCard } from "../../../../../dist/content/operators/vanguard/tactician/closure/unit.js";
import { resolve, operatorId, tokenId } from "../../../../../dist/content/operators/vanguard/tactician/closure/parameters.js";
import { createRosterEffects } from "../../../../../dist/content/operators/vanguard/tactician/closure/talent.js";
import * as muelsyse from "../../../../../dist/content/operators/vanguard/tactician/muelsyse/unit.js";
import { resolve as resolveMuelsyse, tokenId as flowId } from "../../../../../dist/content/operators/vanguard/tactician/muelsyse/parameters.js";
import * as melantha from "../../../../../dist/content/operators/guard/dreadnought/melantha/unit.js";
import { resolve as resolveMelantha } from "../../../../../dist/content/operators/guard/dreadnought/melantha/parameters.js";
import { tables } from "../../../../helpers/tables.js";
import { battle, emptyDeployment, account, player } from "../../../../helpers/battle.js";
import { vitality } from "../../../../helpers/attribute.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { deploy, request } from "./scenario.js";

const profile = { elite: 2, level: 90, potential: 1, trust: 100, skillLevel: 10, module: null };
const guard = resolveMelantha({ ...profile, elite: 0, level: 1, skillIndex: 0, skillLevel: 1 }, tables);
const guardUnit = melantha.create(guard);

function setup(skillIndex, configuration = {}) {
    const p = resolve({ ...profile, skillIndex, ...configuration }, tables);
    const initial = battle([], {
        initialCards: [
            { definition: createCard(p), unitDefinition: create(p) },
            { definition: melantha.createCard(guard), unitDefinition: guardUnit },
        ],
        rosterEffects: createRosterEffects(p),
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 50 } },
    });
    const ownerCard = cards.all(initial, player(initial)).find(card => card.unitDefinition.id === operatorId).ref;
    const guardCard = cards.all(initial, player(initial)).find(card => card.unitDefinition.id === guardUnit.id).ref;
    const owner = deploy(initial, ownerCard, [1, 1], "RIGHT");
    const token = cards.all(owner.state, player(owner.state)).find(card => card.unitDefinition.id === tokenId);
    const center = deploy(owner.state, token.ref, [4, 1]);
    return { p, initial, ownerCard, guardCard, owner: owner.value, center: center.value, state: center.state };
}

function hit(state, source, target) {
    return damage(state, { attackHit: null, source, target, parameters: parameters(100, "TRUE") }).state;
}

function start(state, owner, p) {
    state = chargeAndRequest(state, owner, p.skill.sp.cost.default);
    return advanceUntil(state, current => owner.get(current).skill.activation !== null, 18);
}

test("Extreme Scheduling changes only its account and Rhodes Island cards before Closure deploys", () => {
    const p = resolve({ ...profile, skillIndex: 0, potential: 3, module: { id: "uniequip_002_closur", level: 3 } }, tables);
    const squad = {
        ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 50 },
        initialCards: [{ definition: createCard(p), unitDefinition: create(p) }], initialUnits: [],
    };
    const initial = battle([], { deployments: [
        { ...squad, id: "baseline", initialEffects: [] },
        { ...squad, id: "scheduling", initialEffects: createRosterEffects(p) },
    ] });
    const [baseline, boosted] = initial.deployments.keys();
    const [ownerCard] = cards.all(initial, boosted).map(cards.ref);
    const { state, value: owner } = deploy(initial, ownerCard, [1, 1], "RIGHT");
    assert.equal(dp.resolveMin(boosted.get(initial).dp), -6);
    assert.deepEqual(cards.all(state, baseline).map(card => card.unitDefinition.id).toArray(), [operatorId]);
    assert.equal(dp.resolveMin(baseline.get(state).dp), 0);
    assert.ok(cards.all(state, boosted).some(card => card.unitDefinition.id === tokenId));
    near(cards.queryUnit(initial, ownerCard, resolveAttack), p.attributes.attack * 1.08);
    near(resolveAttack(state, owner.get(state)), p.attributes.attack * 1.08);
});

test("a marked ally gets TAC-X and grants blocked damage only to the marking owner, without becoming a summon", () => {
    let { state, owner, center, p } = setup(0, { module: { id: "uniequip_002_closur", level: 1 } });
    const other = placeOperator(state, create(p), [2, 2]);
    const ally = placeOperator(other.state, guardUnit, [5, 1]);
    const enemy = target(ally.state, [5, 1], { blockable: { volume: 1, restrictions: [] } });
    state = step(enemy.state, []);
    assert.equal(blockerOf(state, enemy.ref), ally.ref);
    const hp = ref => ref.get(state).vitality.health.hp;
    const before = hp(ally.ref);
    state = hit(state, enemy.ref, ally.ref);
    near(hp(ally.ref), before - 85);
    state = hit(hit(state, owner, enemy.ref), other.ref, enemy.ref);
    near(hp(enemy.ref), 10000 - 150 - 100);
    const otherCard = cards.all(state, player(state)).find(card => card.unitDefinition.tacticianOwner === other.ref);
    state = deploy(state, otherCard.ref, [5, 2]).state;
    state = retreat(state, center);
    state = hit(state, owner, enemy.ref);
    near(hp(enemy.ref), 10000 - 350);
    state = hit(state, other.ref, enemy.ref);
    near(hp(enemy.ref), 10000 - 500);
    state = retreat(state, owner);
    assert.equal(ally.ref.get(state).lifecycle, "ACTIVE");
});

test("S1 shields only at cast start, never stacks its shield and recalculates the half-interval on recast", () => {
    let { state, owner, center, p } = setup(0);
    const balance = account(state).dp.balance;
    state = chargeAndRequest(state, owner, p.skill.sp.cost.default);
    const late = placeOperator(state, guardUnit, [5, 1]);
    state = advanceTo(late.state, 40);
    assert.equal(account(state).dp.balance, balance);
    state = step(state, []);
    assert.equal(account(state).dp.balance, balance + 1);
    state = hit(state, null, late.ref);
    assert.equal(late.ref.get(state).vitality.health.hp, guard.attributes.maxHp - 100);
    state = advanceTo(state, 241);
    assert.equal(account(state).dp.balance, balance + 3);
    state = chargeAndRequest(state, owner, p.skill.sp.cost.default);
    state = advanceTo(state, state.tick + 31);
    assert.equal(account(state).dp.balance, balance + 4);
    state = hit(hit(state, null, center), null, center);
    assert.equal(center.get(state).vitality.health.hp, p.center.attributes.maxHp - 100);
});

test("S2 reaches a remote ally's blocker, grants defense in coverage and restores all periodic DP", () => {
    let { state, p, owner } = setup(1);
    const balance = account(state).dp.balance;
    const ally = placeOperator(state, guardUnit, [5, 2]);
    const enemy = target(ally.state, [5, 2], { blockable: { volume: 1, restrictions: [] } });
    state = update(enemy.state, ally.ref, setRestriction({ id: "test/idle", group: null, value: { allows: () => false } }));
    state = start(state, owner, p);
    const active = owner.get(state).skill.activation;
    assert.equal(account(state).dp.balance, balance + 10);
    const unit = ally.ref.get(state);
    assert.equal(resolveCapacity(unit.definition.blocker, unit.blocker), 2);
    near(resolveDefense(state, unit), guard.attributes.defense * 1.6);
    state = advanceUntil(state, current => enemy.ref.get(current).vitality.health.hp < 10000, 35);
    near(enemy.ref.get(state).vitality.health.hp, 10000 - resolveAttack(state, owner.get(state)) * 1.5);
    state = advanceTo(state, active.duration.endsAtTick + 1);
    assert.equal(account(state).dp.balance, balance + 25);
    near(resolveDefense(state, ally.ref.get(state)), guard.attributes.defense);
});

test("only the winning S2 refunds a free deployment after one tick and ignores both movement kinds", () => {
    let { state, p, owner, guardCard } = setup(1);
    const other = placeOperator(state, create(p), [2, 2]);
    const center = cards.all(other.state, player(other.state)).find(card => card.unitDefinition.tacticianOwner === other.ref);
    state = deploy(other.state, center.ref, [4, 2]).state;
    state = start(chargeAndRequest(state, other.ref, p.skill.sp.cost.default), owner, p);
    const balance = account(state).dp.balance;
    state = cards.deploy(state, { ...request(guardCard, [5, 1], "RIGHT"), quote: { dp: null, slots: 1, stock: 1 } });
    const [unit] = guardCard.get(state).units;
    assert.equal(unit.get(state).deployable.cost, 13);
    state = step(state, []);
    assert.equal(account(state).dp.balance, balance);
    state = step(state, []);
    assert.equal(account(state).dp.balance, balance + 6);
    for (const kind of ["SELF", "EXTERNAL"]) {
        const moved = redeploy(state, unit, [5, 2], null, kind);
        assert.ok(moved.value);
        const after = advanceTo(moved.state, moved.state.tick + 2);
        assert.equal(account(after).dp.balance, balance + 6);
    }
});

test("S3 excludes the copied layer of a marked Flow's range", () => {
    let { state, owner, p, guardCard } = setup(2);
    const summoner = placeOperator(state, muelsyse.create(resolveMuelsyse({ ...profile, skillIndex: 0 }, tables)), [3, 2]);
    const card = cards.all(summoner.state, player(summoner.state)).find(card => card.unitDefinition.id === flowId);
    const flow = deploy(summoner.state, card.ref, [6, 1]);
    state = chargeAndRequest(flow.state, flow.value, 100);
    state = cards.deploy(state, request(guardCard, [6, 1], "RIGHT"));
    assert.ok(flow.value.get(state).range.tiles.some(([x, y]) => x === 1 && y === 0));
    const enemy = target(state, [7, 1]);
    state = start(enemy.state, owner, p);
    state = advanceTo(state, state.tick + 30);
    assert.equal(isSlowedDown(state, enemy.ref), false);
});

test("S3 borrows a marked ally's reach, slows through a block and counts multi-target rounds once", () => {
    let { state, p, owner } = setup(2);
    const balance = account(state).dp.balance;
    const ally = placeOperator(state, guardUnit, [6, 1]);
    state = update(ally.state, ally.ref, setRestriction({ id: "test/idle", group: null, value: { allows: () => false } }));
    const first = target(state, [7, 1], { vitality: vitality(100000) });
    state = effects.install(first.state, first.ref, damageBlockOnce(), {
        source: first.ref, scopes: [], enabled: true, expiration: { type: "INFINITE" }, durable: false, resistable: false,
    }).state;
    state = start(state, owner, p);
    const active = owner.get(state).skill.activation;
    state = advanceUntil(state, current => isSlowedDown(current, first.ref), 10);
    assert.equal(first.ref.get(state).vitality.health.hp, 100000);
    const second = target(state, [5, 1], { vitality: vitality(100000) });
    const third = target(second.state, [2, 1], { vitality: vitality(100000) });
    const stacks = current => effects.stacks(effects.forHost(current, first.ref).find(e => e.definition.id === "control/slow-down"));
    state = advanceUntil(third.state, current => stacks(current) === 9, 240);
    assert.equal(isSlowedDown(state, second.ref), false);
    state = advanceUntil(state, current => isSlowedDown(current, second.ref), 30);
    assert.equal(stacks(state), 10);
    state = advanceUntil(state, current => isSlowedDown(current, third.ref), 240);
    assert.equal(stacks(state), 10);
    near(first.ref.get(state).vitality.health.hp, 100000 - 18 * resolveAttack(state, owner.get(state)) * 2.5);
    state = advanceTo(state, active.duration.endsAtTick + 1);
    assert.equal(account(state).dp.balance, balance + 18);
    state = advanceTo(state, state.tick + 90);
    assert.equal(isSlowedDown(state, first.ref), false);
});
