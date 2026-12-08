// Contract: [Content](../../../../../docs/architecture/content.md), [Effect](../../../../../docs/architecture/effect.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { resolve } from "../../../../../dist/content/operators/specialist/executor/gravel/parameters.js";
import { create, createCard } from "../../../../../dist/content/operators/specialist/executor/gravel/unit.js";
import { create as createOperatorCard } from "../../../../../dist/content/operators/common/card.js";
import * as units from "../../../../../dist/core/unit/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { replace as replaceCard } from "../../../../../dist/core/battle/deployment/deck/index.js";
import * as deployment from "../../../../../dist/core/battle/deployment/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { advanceActions } from "../../../../../dist/core/battle/step.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { allyUntargetable } from "../../../../../dist/core/effects/visibility.js";
import { disarm } from "../../../../../dist/core/effects/abnormal/index.js";
import { isBarrier } from "../../../../../dist/core/effects/protection.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { fixtureBattle, spawn } from "../../../../helpers/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { unit } from "../../../../helpers/action-fixture.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { definition as skillDefinition } from "../../../../helpers/skill.js";
import { effectInitial } from "../../../../helpers/effect.js";

const tables = await loadTables();
const profile = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_gravel", level: 3 };
const placement = { occupancy: { tile: [0, 0], direction: "RIGHT" }, facing: { direction: "RIGHT" } };
function setup(overrides = {}, initial = fixtureBattle()) {
    const config = resolve({ ...profile, ...overrides }, tables);
    const actor = spawn(initial, create(config), [0.5, 0.5], placement);
    return { host: actor.ref, state: actor.state, config };
}
function near(actual, expected) {
    assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} should equal ${expected}`);
}
function until(state, tick) {
    for (let i = state.tick + 1; i <= tick; i++) state = effects.advance({ ...state, tick: i });
    return state;
}
function activeBarrier(state, host) {
    return effects.forHost(state, host).filter(isBarrier).find(effect => effect.lifecycle === "ACTIVE");
}

test("Gravel resolves cost talent, passive skill levels, potential bonus and all X module effects", () => {
    const build = overrides => resolve({ ...profile, ...overrides }, tables);
    assert.equal(build({ elite: 0, level: 45, skillLevel: 4 }).attributes.cost, 6);
    assert.throws(() => build({ elite: 0, level: 45, skillLevel: 4, skillIndex: 1 }), /locked/);
    assert.equal(build({ elite: 1, level: 60, skillLevel: 7 }).aura, null);
    assert.equal(build({}).attributes.cost, 7);
    assert.equal(build({ potential: 6 }).attributes.cost, 5);
    assert.equal(build({ potential: 5 }).aura.defense, 0.08);
    for (const [level, reduction] of [[1, 0], [2, 90], [3, 150]]) {
        const config = build({ module: { ...moduleX, level } });
        assert.equal(config.refundRate, 0.8);
        assert.equal(config.redeployReduction, reduction);
    }
    assert.throws(() => build({ module: moduleX, trust: 99 }), /trust/);
});

test("Gravel S1 immediately gains defense, follows the current effect duration and ends without losing the talent aura", () => {
    const { state: initial, host, config } = setup();
    const base = config.attributes.defense;
    near(resolveDefense(initial, host.get(initial)), base * 5.06);
    let state = until(initial, 1);
    near(resolveDefense(state, host.get(state)), base * (1.06 + 4 * 359 / 360));
    state = until(state, 29);
    near(resolveDefense(state, host.get(state)), base * (1.06 + 4 * 331 / 360));
    state = until(state, 30);
    near(resolveDefense(state, host.get(state)), base * (1.06 + 4 * 11 / 12));
    state = until(state, 360);
    near(resolveDefense(state, host.get(state)), base * 1.06);
    assert.equal(effects.forHost(state, host).some(effect => effect.definition.id === "gravel/shadow-strike"), false);
});

test("Gravel S1 resolves the latest expiration without a tick or changing an older battle state", () => {
    const { state: initial, host, config } = setup();
    const base = config.attributes.defense;
    const defense = effects.forHost(initial, host).find(effect => effect.definition.id === "gravel/shadow-strike");
    let state = effects.setExpiration(initial, effects.ref(defense), { ...defense.expiration, remaining: 180 });
    near(resolveDefense(state, host.get(state)), base * 3.06);
    near(resolveDefense(initial, host.get(initial)), base * 5.06);
    state = effects.remove(state, effects.ref(defense));
    near(resolveDefense(state, host.get(state)), base * 1.06);
});

test("Gravel S2 snapshots maximum HP, proportionally decays the remaining barrier and absorbs before HP", () => {
    const { state: initial, host, config } = setup({ skillIndex: 1 });
    const amount = config.attributes.maxHp * 2.5;
    near(activeBarrier(initial, host).state.amount, amount);
    const hp = host.get(initial).vitality.health.hp;
    const blocked = damage(initial, { source: null, target: host, parameters: parameters(amount * 0.5, "TRUE") });
    assert.equal(blocked.value.type, "CANCELLED");
    let state = blocked.state;
    assert.equal(host.get(state).vitality.health.hp, hp);
    state = until(state, 29);
    near(activeBarrier(state, host).state.amount, amount * 0.5);
    state = until(state, 30);
    const remaining = amount * 0.5 * 0.9;
    near(activeBarrier(state, host).state.amount, remaining);
    state = damage(state, { source: null, target: host, parameters: parameters(remaining + 100, "TRUE") }).state;
    assert.equal(activeBarrier(state, host), undefined);
    near(host.get(state).vitality.health.hp, hp - 100);
});

function enemyWithHitSp(state) {
    const skill = skillDefinition({
        id: "victim-hit",
        sp: { initial: 0, capacity: 10, recovery: { type: "HIT", amount: 1 }, recoverySpeed: attribute(0), recoveryMultiplier: attribute(1) },
        activation: null,
    });
    return spawn(state, unit(1, {
        vitality: vitality(10000, { defense: attribute(100) }),
        skill: { definition: skill },
        blockable: { volume: 1, restrictions: [] },
    }).definition, [0.9, 0.5]);
}

test("Gravel's two timed hits halve calculated damage individually and only the first grants HIT SP", () => {
    const { state: initial, host, config } = setup();
    const enemy = enemyWithHitSp(initial);
    let state = advanceActions(enemy.state);
    for (let tick = 1; tick <= 22; tick++) state = advanceActions({ ...state, tick });
    const hits = state.events.filter(event => event.type === "DAMAGE" && event.targetUnitId === enemy.ref.id);
    assert.equal(hits.length, 2);
    assert.ok(hits[0].tick < hits[1].tick);
    near(hits[0].amount, (config.attributes.attack - 100) * 0.5);
    near(hits[1].amount, hits[0].amount);
    assert.equal(enemy.ref.get(state).skill.sp.value, 1);
    assert.deepEqual(state.events.filter(event => event.type === "ACTION_RELEASED").map(event => event.tick), hits.map(hit => hit.tick));
    assert.equal(actions.hasExecution(state, host, "normal-attack"), true);
});

test("Gravel drains both due releases in the same tick, preserving each damage and first HIT SP", () => {
    const { state: initial, host, config } = setup();
    const enemy = enemyWithHitSp(initial);
    let state = units.update(enemy.state, host, actions.setIntervalRange({ min: 1, max: 1 }));
    state = advanceActions(state);
    for (let tick = 1; tick <= 2; tick++) state = advanceActions({ ...state, tick });
    const events = state.events.filter(event => event.type === "ACTION_RELEASED" || event.type === "DAMAGE");
    assert.deepEqual(events.map(event => [event.type, event.tick]), [
        ["ACTION_RELEASED", 2], ["DAMAGE", 2],
        ["ACTION_RELEASED", 2], ["DAMAGE", 2],
    ]);
    for (const hit of events.filter(event => event.type === "DAMAGE")) {
        near(hit.amount, (config.attributes.attack - 100) * 0.5);
    }
    assert.equal(enemy.ref.get(state).skill.sp.value, 1);
});

test("Gravel's second hit is cancelled if disarm intervenes between the two release events", () => {
    const { state: initial, host } = setup();
    const enemy = enemyWithHitSp(initial);
    let state = advanceActions(enemy.state);
    for (let tick = 1; tick <= 13; tick++) state = advanceActions({ ...state, tick });
    assert.equal(state.events.filter(event => event.type === "DAMAGE").length, 1);
    state = effects.install(state, host, disarm, effectInitial).state;
    for (let tick = 14; tick <= 22; tick++) state = advanceActions({ ...state, tick });
    assert.equal(state.events.filter(event => event.type === "DAMAGE").length, 1);
    assert.equal(state.events.filter(event => event.type === "ACTION_RELEASED").length, 1);
    assert.equal(enemy.ref.get(state).skill.sp.value, 1);
});

function ally(state, id, cost, category = "DEFAULT") {
    return spawn(state, unit(id, {
        side: "ALLY",
        baseDeploymentCost: cost,
        vitality: vitality(10000, { defense: attribute(100) }),
        targetable: { category, hatred: "CREATION_ORDER", taunt: attribute(0), restrictions: [] },
    }).definition, [id + 0.5, 0.5]);
}

test("Gravel's aura samples ally targetability and cost on attachment and entry, and clears on departure", () => {
    const cheap = ally(fixtureBattle(), 1, 10);
    const expensive = ally(cheap.state, 2, 11);
    const device = ally(expensive.state, 3, undefined);
    const wrongCategory = ally(device.state, 4, 0, "DEVICE");
    const isolatedAlly = ally(wrongCategory.state, 5, 9);
    const initialIsolation = effects.install(isolatedAlly.state, isolatedAlly.ref, allyUntargetable, effectInitial);
    const { state: initial, host } = setup({}, initialIsolation.state);
    const late = ally(initial, 6, 9);
    let state = late.state;
    near(resolveDefense(state, cheap.ref.get(state)), 106);
    near(resolveDefense(state, expensive.ref.get(state)), 100);
    near(resolveDefense(state, device.ref.get(state)), 106);
    near(resolveDefense(state, wrongCategory.ref.get(state)), 100);
    near(resolveDefense(state, late.ref.get(state)), 106);
    near(resolveDefense(state, isolatedAlly.ref.get(state)), 100);
    const isolated = effects.install(state, cheap.ref, allyUntargetable, effectInitial);
    state = isolated.state;
    near(resolveDefense(state, cheap.ref.get(state)), 106);
    state = until(state, 30);
    near(resolveDefense(state, cheap.ref.get(state)), 106);
    state = effects.remove(state, isolated.value);
    state = effects.remove(state, initialIsolation.value);
    state = until(state, 60);
    near(resolveDefense(state, cheap.ref.get(state)), 106);
    near(resolveDefense(state, isolatedAlly.ref.get(state)), 100);

    const aura = effects.ref(effects.forHost(state, host).find(effect => effect.definition.id === "gravel/small-support"));
    state = effects.setEnabled(state, aura, false);
    near(resolveDefense(state, cheap.ref.get(state)), 100);
    state = effects.setEnabled(state, aura, true);
    near(resolveDefense(state, cheap.ref.get(state)), 106);
    near(resolveDefense(state, isolatedAlly.ref.get(state)), 106);
    state = units.remove(state, host, { reason: "RETREAT" });
    for (const target of [cheap.ref, expensive.ref, device.ref, wrongCategory.ref, isolatedAlly.ref, late.ref]) {
        near(resolveDefense(state, target.get(state)), 100);
    }
});

function dummy(id, groupTags) {
    return {
        id, hooks: Hooks.empty(),
        classification: { type: "OPERATOR", side: "ALLY", profession: "GUARD", subProfession: "DREADNOUGHT", groupTags, extraProfessions: [] },
        vitality: vitality(100, { defense: attribute(100) }),
        targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0), restrictions: [] },
        occupancy: { slot: "OCCUPANT" }, deployable: { retreatRestrictions: [], refund: null },
    };
}
function deploy(state, card, tilePosition) {
    return cards.deploy(state, { card, tilePosition, direction: "RIGHT", quote: null, restrictions: [] });
}

test("Gravel X3 cuts only existing Kazimierz redeployment timers once and refunds eighty percent of actual cost", () => {
    const config = resolve({ ...profile, module: moduleX }, tables);
    let state = battle([], {
        deployment: { costCeiling: 99, dp: { initial: 99, min: 0, max: 99, recoveryInterval: null }, slot: { limit: 4 } },
        initialCards: [
            { definition: createCard(config), unitDefinition: create(config) },
            { definition: createOperatorCard({ placement: "MELEE", cost: 9, redeployTime: 20 }), unitDefinition: dummy("kazimierz", ["kazimierz"]) },
            { definition: createOperatorCard({ placement: "MELEE", cost: 9, redeployTime: 20 }), unitDefinition: dummy("other", ["columbia"]) },
            { definition: createOperatorCard({ placement: "MELEE", cost: 9, redeployTime: 20 }), unitDefinition: dummy("ready", ["kazimierz"]) },
        ],
    });
    const [gravel, kazimierz, other, ready] = [...cards.all(state)].map(cards.ref);
    const first = deploy(state, kazimierz, [1, 0]);
    state = deployment.retreat(first.state, first.value);
    const second = deploy(state, other, [2, 0]);
    state = deployment.retreat(second.state, second.value);
    assert.equal(kazimierz.get(state).supply.cooldown, 600);
    const placed = deploy(state, gravel, [0, 0]);
    state = placed.state;
    assert.equal(kazimierz.get(state).supply.cooldown, 450);
    assert.equal(other.get(state).supply.cooldown, 600);
    assert.equal(ready.get(state).supply.cooldown, 0);
    state = until(state, 30);
    assert.equal(kazimierz.get(state).supply.cooldown, 450);
    const before = state.deployment.dp;
    state = deployment.retreat(state, placed.value);
    assert.equal(state.deployment.dp.balance - before.balance, Math.floor(config.attributes.cost * 0.8));
    assert.equal(kazimierz.get(state).supply.cooldown, 450);

    for (let round = 1; round <= 2; round++) {
        while (gravel.get(state).supply.cooldown > 0) state = step(state, []);
        const placedAgain = deploy(state, gravel, [0, 0]);
        const paid = placedAgain.value.get(placedAgain.state).deployable.cost;
        const beforeRefund = placedAgain.state.deployment.dp.balance;
        state = deployment.retreat(placedAgain.state, placedAgain.value);
        assert.equal(state.deployment.dp.balance - beforeRefund, Math.floor(paid * 0.8));
        if (round === 2) assert.ok(Math.floor(paid * 0.8) > config.attributes.cost);
    }
});

test("Gravel aura samples the latest Card base cost on attachment rather than the increased price", () => {
    const config = resolve(profile, tables);
    let state = battle([], {
        deployment: { costCeiling: 99, dp: { initial: 99, min: 0, max: 99, recoveryInterval: null }, slot: { limit: 4 } },
        initialCards: [
            { definition: createCard(config), unitDefinition: create(config) },
            { definition: createOperatorCard({ placement: "MELEE", cost: 9, redeployTime: 1 }), unitDefinition: dummy("cheap", []) },
        ],
    });
    const [gravel, cheap] = [...cards.all(state)].map(cards.ref);
    const first = deploy(state, cheap, [1, 0]);
    state = deployment.retreat(first.state, first.value);
    while (cheap.get(state).supply.cooldown > 0) state = step(state, []);
    const actor = deploy(state, gravel, [0, 0]);
    const redeployed = deploy(actor.state, cheap, [1, 0]);
    state = redeployed.state;
    assert.equal(redeployed.value.get(state).deployable.cost, 13);
    near(resolveDefense(state, redeployed.value.get(state)), 106);
    state = replaceCard(state, cards.dp.setCostContribution(cheap.get(state), {
        id: "base-cost-change", group: null, value: cards.dp.create({ baseAddition: 2 }),
    }));
    near(resolveDefense(state, redeployed.value.get(state)), 106);
    state = step(state, []);
    near(resolveDefense(state, redeployed.value.get(state)), 106);

    const aura = effects.ref(effects.forHost(state, actor.value).find(effect => effect.definition.id === "gravel/small-support"));
    state = effects.setEnabled(state, aura, false);
    state = effects.setEnabled(state, aura, true);
    near(resolveDefense(state, redeployed.value.get(state)), 100);
    state = replaceCard(state, cards.dp.removeCostContribution(cheap.get(state), "base-cost-change"));
    near(resolveDefense(state, redeployed.value.get(state)), 100);
    state = step(state, []);
    near(resolveDefense(state, redeployed.value.get(state)), 100);
    state = effects.setEnabled(state, aura, false);
    state = effects.setEnabled(state, aura, true);
    near(resolveDefense(state, redeployed.value.get(state)), 106);
});
