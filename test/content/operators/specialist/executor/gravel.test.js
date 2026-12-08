// Contract: [Gravel](../../../../../docs/content/operators/specialist/executor/gravel.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/specialist/executor/gravel/parameters.js";
import { create, createCard } from "../../../../../dist/content/operators/specialist/executor/gravel/unit.js";
import { create as createOperatorCard } from "../../../../../dist/content/operators/common/card.js";
import * as units from "../../../../../dist/core/unit/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { replace as replaceCard } from "../../../../../dist/core/battle/deployment/deck/index.js";
import * as deployment from "../../../../../dist/core/battle/deployment/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { isBarrier } from "../../../../../dist/core/effects/protection.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceTo, near } from "../../../../helpers/scenario.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { definition as skillDefinition } from "../../../../helpers/skill.js";

const profile = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_gravel", level: 3 };
const scene = () => battle([], { rows: 1, columns: 32, siteCondition: normalSite, rngState: 7 });
function setup(overrides = {}, initial = scene()) {
    const config = resolve({ ...profile, ...overrides }, tables);
    const actor = placeOperator(initial, create(config), [0, 0]);
    return { host: actor.ref, state: actor.state, config };
}
function activeBarrier(state, host) {
    return effects.forHost(state, host).filter(isBarrier).find(effect => effect.lifecycle === "ACTIVE");
}

test("Gravel S1 immediately gains defense, follows the current effect duration and ends without losing the talent aura", () => {
    const { state: initial, host, config } = setup();
    const base = config.attributes.defense;
    near(resolveDefense(initial, host.get(initial)), base * 5.06);
    let state = advanceTo(initial, 180);
    near(resolveDefense(state, host.get(state)), base * 3.06);
    state = advanceTo(state, 360);
    near(resolveDefense(state, host.get(state)), base * 1.06);
    assert.equal(effects.forHost(state, host).some(effect => effect.definition.id === "gravel/shadow-strike"), false);
});

test("Gravel S2 snapshots maximum HP, proportionally decays the remaining barrier and absorbs before HP", () => {
    const { state: initial, host, config } = setup({ skillIndex: 1 });
    const amount = config.attributes.maxHp * 2.5;
    const hp = host.get(initial).vitality.health.hp;
    const blocked = damage(initial, { source: null, target: host, parameters: parameters(amount * 0.5, "TRUE") });
    assert.equal(blocked.value.type, "CANCELLED");
    let state = blocked.state;
    assert.equal(host.get(state).vitality.health.hp, hp);
    state = advanceTo(state, 30);
    const remaining = amount * 0.5 * 0.9;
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
    return target(state, [0.4, 0], {
        vitality: vitality(10000, { defense: attribute(100) }),
        skill: { definition: skill },
        blockable: { volume: 1, restrictions: [] },
    });
}

test("Gravel's two timed hits halve calculated damage individually and only the first grants HIT SP", () => {
    const { state: initial, host, config } = setup();
    const enemy = enemyWithHitSp(initial);
    let state = enemy.state;
    const events = [];
    while (state.tick <= 22) {
        state = step(state, []);
        events.push(...state.events);
    }
    const hits = events.filter(event => event.type === "DAMAGE" && event.targetUnitId === enemy.ref.id);
    assert.equal(hits.length, 2);
    assert.ok(hits[0].tick < hits[1].tick);
    near(hits[0].amount, (config.attributes.attack - 100) * 0.5);
    near(hits[1].amount, hits[0].amount);
    assert.equal(enemy.ref.get(state).skill.sp.value, 1);

});

function dummy(id, groupTags) {
    return {
        id, hooks: Hooks.empty(),
        side: { value: "ALLY" }, tags: { groups: groupTags, filters: [] },
        vitality: vitality(100, { defense: attribute(100) }),
        targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0), restrictions: [] },
        occupancy: { slot: "OCCUPANT" }, deployable: { retreatRestrictions: [], refund: null },
    };
}
function findCard(state, id) {
    const card = cards.all(state).find(card => card.unitDefinition.id === id);
    assert.ok(card);
    return cards.ref(card);
}
function deploy(state, card, tilePosition) {
    return cards.deploy(state, { card, tilePosition, direction: "RIGHT", quote: null, restrictions: [] });
}

test("Gravel X3 cuts only existing Kazimierz redeployment timers once", () => {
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
    const gravel = findCard(state, "char_237_gravel");
    const kazimierz = findCard(state, "kazimierz");
    const other = findCard(state, "other");
    const ready = findCard(state, "ready");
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
    state = advanceTo(state, 30);
    assert.equal(kazimierz.get(state).supply.cooldown, 420);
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
    const gravel = findCard(state, "char_237_gravel");
    const cheap = findCard(state, "cheap");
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

    state = units.remove(state, actor.value, { reason: "RETREAT" });
    near(resolveDefense(state, redeployed.value.get(state)), 100);
});
