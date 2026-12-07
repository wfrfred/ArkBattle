// Contract: [Content](../../../../../docs/architecture/content.md), [Deployment](../../../../../docs/architecture/deployment.md), [Navigation](../../../../../docs/architecture/navigation.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { resolve } from "../../../../../dist/content/operators/vanguard/charger/wild-mane/parameters.js";
import { create, createCard } from "../../../../../dist/content/operators/vanguard/charger/wild-mane/unit.js";
import { create as createOperatorCard } from "../../../../../dist/content/operators/common/card.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import * as deployment from "../../../../../dist/core/battle/deployment/index.js";
import { replace as replaceCard } from "../../../../../dist/core/battle/deployment/deck/index.js";
import { advanceActions } from "../../../../../dist/core/battle/step.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { fixtureBattle, spawn } from "../../../../helpers/unit.js";
import { battle, emptyDeployment } from "../../../../helpers/battle.js";
import { unit } from "../../../../helpers/action-fixture.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const tables = await loadTables();
const profile = { elite: 2, level: 70, trust: 100, potential: 1, skillIndex: 1, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_wildmn", level: 3 };
const build = (overrides = {}) => resolve({ ...profile, ...overrides }, tables);
function setup(overrides = {}) {
    const p = build(overrides);
    const host = spawn(fixtureBattle(), create(p), [3, 0], {
        occupancy: { tile: [3, 0], direction: "RIGHT" }, facing: { direction: "RIGHT" },
    });
    return { ...host, p };
}
function activate(state, host) {
    state = skills.modify(state, host, 100, false).state;
    return skills.activate(state, skills.ref(host.get(state).skill), null).state;
}

test("Wild Mane resolves both skills, E1/E2 talent, and all X levels", () => {
    assert.equal(build({ elite: 0, level: 45, skillIndex: 0, skillLevel: 4 }).talent, null);
    assert.throws(() => build({ elite: 0, level: 45, skillLevel: 4 }), /locked/);
    assert.equal(build({ elite: 1, level: 60, skillLevel: 7 }).talent.repeat, false);
    assert.equal(build().talent.maxStacks, 5);
    assert.equal(build().refundLimit, "BASE_COST");
    assert.deepEqual(create(build()).deployable.refund, { rate: 1, limit: "BASE_COST" });
    for (const [level, cooldown] of [[1, 80], [2, 70], [3, 65]]) {
        const p = build({ module: { ...moduleX, level } });
        assert.equal(p.attributes.redeployTime, cooldown);
        assert.equal(p.talent.maxStacks, 5);
        assert.equal(p.killDp, 2);
        assert.equal(p.refundLimit, "DEPLOYMENT_COST");
        assert.deepEqual(create(p).deployable.refund, { rate: 1, limit: "DEPLOYMENT_COST" });
    }
    assert.throws(() => build({ module: moduleX, trust: 99 }), /trust/);
});

test("Wild Mane X rejects missing or malformed refund talents rather than falling back to base cost", () => {
    for (const alter of [
        stage => { stage.parts = stage.parts.filter(part =>
            !part.addOrOverrideTalentDataBundle.candidates?.some(candidate => candidate.prefabKey === "10")); },
        (_stage, refund) => { refund.blackboard[0].value = 0.5; },
        (_stage, refund) => { refund.blackboard = []; },
        (_stage, refund) => { refund.blackboard[0].valueStr = "1"; },
    ]) {
        const equipment = structuredClone(tables.battleEquipment[moduleX.id]);
        const stage = equipment.phases[2];
        const refund = stage.parts.flatMap(part => part.addOrOverrideTalentDataBundle.candidates ?? [])
            .find(candidate => candidate.prefabKey === "10");
        alter(stage, refund);
        const source = { ...tables, battleEquipment: { ...tables.battleEquipment, [moduleX.id]: equipment } };
        assert.throws(() => resolve({ ...profile, module: moduleX }, source),
            /refund talent|withdraw_cost_recover_ratio/);
    }
});

test("Wild Mane S1 takes effect on each deployment and expires", () => {
    const { state: initial, ref: host, p } = setup({ skillIndex: 0 });
    assert.equal(actions.resolveSpeed(host.get(initial)), 235);
    assert.equal(host.get(initial).action.actions.get("charge-attack"), undefined);
    const state = skills.advance({ ...initial, tick: p.skill.durationTicks }, host);
    assert.equal(actions.resolveSpeed(host.get(state)), 100);
    assert.equal(host.get(state).skill.activation, null);
});

function target(state, position) {
    return spawn(state, { ...unit(1, { hp: 10000 }).definition,
        locomotion: { speed: attribute(1), halfBodyWidth: 0.1, steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 } },
        shiftable: { massLevel: attribute(1), restrictions: [], body: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 }, mass: 1, frictionFactor: 0 } },
        blockable: { volume: 1, restrictions: [] },
    }, position, { locomotion: { mode: "WALK" } });
}

test("Wild Mane's ordinary and S2 attacks stretch to the full interval under a slow attack period", () => {
    for (const [active, release] of [[false, 27], [true, 45]]) {
        const { state: initial, ref: host } = setup();
        const enemy = target(initial, [3.6, 0]);
        let state = active ? activate(enemy.state, host) : enemy.state;
        const duration = active ? 36 : 30;
        state = update(state, host, actions.setIntervalContribution({
            id: "long-period", group: null,
            value: [modifier({ finalAddition: 3 * duration - actions.resolveBaseInterval(host.get(state)) })],
        }));
        state = advanceActions(state);
        for (let tick = 1; tick < release; tick++) state = advanceActions({ ...state, tick });
        assert.equal(state.events.some(event => event.type === "ACTION_RELEASED"), false);
        state = advanceActions({ ...state, tick: release });
        assert.ok(state.events.some(event => event.type === "ACTION_RELEASED"));
    }
});

test("Wild Mane S2 mode switch and directional versus corrected radial force", () => {
    for (const [position, direction, force] of [
        [[3.6, 0.3], [1, 0], 400],
        [[2.6, 0], [-1, 0], 100],
        [[3.25, 0], [1, 0], 100],
        [[3.2, 0.4], [1 / Math.sqrt(5), 2 / Math.sqrt(5)], 100],
    ]) {
        const { state: initial, ref: host, p } = setup();
        const enemy = target(initial, position);
        let state = enemy.state;
        state = activate(state, host);
        assert.deepEqual(host.get(state).range.tiles, p.skill.charge.range);
        state = advanceActions(state);
        for (let tick = 1; tick <= 16; tick++) state = advanceActions({ ...state, tick });
        const velocity = enemy.ref.get(state).shiftable.unbalance?.velocity;
        assert.ok(velocity, position.join(","));
        const magnitude = force * 0.02 * state.definition.pushMultiplier / 30;
        for (let axis = 0; axis < 2; axis++) {
            assert.ok(Math.abs(velocity[axis] - direction[axis] * magnitude) < 1e-9,
                `velocity ${velocity}, expected ${direction.map(component => component * magnitude)}`);
        }
        const amount = state.events.find(event => event.type === "DAMAGE" && event.targetUnitId === enemy.ref.id).amount;
        assert.ok(Math.abs(amount - p.attributes.attack * 1.8) < 1e-7);
        state = skills.advance({ ...state, tick: p.skill.durationTicks }, host);
        assert.deepEqual(host.get(state).range.tiles, p.range);
    }
});

function guardDefinition() {
    return {
        id: "guard", hooks: Hooks.empty(),
        classification: { type: "OPERATOR", side: "ALLY", profession: "GUARD", subProfession: "DREADNOUGHT", extraProfessions: [], groupTags: [] },
        vitality: vitality(100), occupancy: { slot: "OCCUPANT" },
        deployable: { retreatRestrictions: [], refund: null },
    };
}
function deckSetup(overrides) {
    const p = build(overrides);
    const state = battle([], { initialCards: [
        { definition: createCard(p), unitDefinition: create(p) },
        { definition: createOperatorCard({ cost: 20, redeployTime: 70, placement: "MELEE" }), unitDefinition: guardDefinition() },
    ], deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 } } });
    const [wild, guard] = cards.all(state).toArray().map(cards.ref);
    return { state, wild, guard, p };
}
function deploy(state, card, tilePosition) {
    return cards.deploy(state, { card, tilePosition, direction: "RIGHT", quote: null, restrictions: [] });
}
test("Wild Mane talent discounts waiting guard cards up to five stacks, consumed only on next successful guard deployment", () => {
    const { state: initial, wild, guard } = deckSetup({ module: moduleX });
    let state = initial;
    for (let count = 1; count <= 6; count++) {
        const entered = deploy(state, wild, [0, 0]);
        assert.ok(entered.value);
        state = entered.state;
        assert.equal(cards.dp.resolveCost(state, guard.get(state)), 20 - Math.min(5, count));
        state = deployment.retreat(state, entered.value);
        state = replaceCard(state, cards.supply.setCooldown(wild.get(state), 0));
    }
    const guardEntered = deploy(state, guard, [1, 0]);
    assert.ok(guardEntered.value);
    assert.equal(cards.dp.resolveCost(guardEntered.state, guard.get(guardEntered.state)), 20);
});

test("Wild Mane X returns current cost and receives two DP for a credited enemy kill", () => {
    const { state: initial, wild, p } = deckSetup({ module: moduleX });
    const first = deploy(initial, wild, [0, 0]);
    let state = deployment.retreat(first.state, first.value);
    assert.equal(state.deployment.dp.balance, 99);
    state = replaceCard(state, cards.supply.setCooldown(wild.get(state), 0));
    const second = deploy(state, wild, [0, 0]);
    state = second.state;
    const enemy = spawn(state, unit(1, { hp: 1 }).definition, [3, 0]);
    state = damage(enemy.state, { source: second.value, target: enemy.ref, parameters: parameters(10, "TRUE") }).state;
    assert.equal(state.deployment.dp.balance, 99 - Math.floor(p.attributes.cost * 1.5) + 2);
    state = deployment.retreat(state, second.value);
    assert.equal(state.deployment.dp.balance, 99);
});


test("Wild Mane E1 discounts only on first actual deployment and a failed guard deployment preserves the discount", () => {
    const { state: initial, wild, guard } = deckSetup({ elite: 1, level: 60, skillLevel: 7 });
    const first = deploy(initial, wild, [0, 0]);
    assert.ok(first.value);
    let state = first.state;
    assert.equal(cards.dp.resolveCost(state, guard.get(state)), 19);
    const rejected = deploy(state, guard, [0, 0]);
    assert.equal(rejected.value, null);
    state = rejected.state;
    assert.equal(cards.dp.resolveCost(state, guard.get(state)), 19);
    const paid = deploy(state, guard, [1, 0]);
    assert.ok(paid.value);
    assert.equal(paid.state.deployment.dp.balance, state.deployment.dp.balance - 19);
    state = deployment.retreat(paid.state, paid.value);
    state = deployment.retreat(state, first.value);
    state = replaceCard(state, cards.supply.setCooldown(wild.get(state), 0));
    assert.equal(cards.dp.resolveCost(state, guard.get(state)), 30);
    const second = deploy(state, wild, [0, 0]);
    assert.ok(second.value);
    assert.equal(cards.dp.resolveCost(second.state, guard.get(second.state)), 30);
});
