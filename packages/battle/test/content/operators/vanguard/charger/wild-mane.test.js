// Contract: [Content](../../../../../../../docs/content/operators/vanguard/charger/wild-mane.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/vanguard/charger/wild-mane/parameters.js";
import { create, createCard } from "../../../../../dist/content/operators/vanguard/charger/wild-mane/unit.js";
import { create as createOperatorCard } from "../../../../../dist/content/operators/common/card.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import * as deployment from "../../../../../dist/core/battle/deployment/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { placeOperator, target as addTarget, chargeAndActivate, advanceUntil, advanceTo } from "../../../../helpers/scenario.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";
import { battle, emptyDeployment, account, player } from "../../../../helpers/battle.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const profile = { elite: 2, level: 70, trust: 100, potential: 1, skillIndex: 1, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_wildmn", level: 3 };
const build = (overrides = {}) => resolve({ ...profile, ...overrides }, tables);
function setup(overrides = {}) {
    const p = build(overrides);
    const host = placeOperator(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), create(p), [3, 0]);
    return { ...host, p };
}
function activate(state, host) {
    return chargeAndActivate(state, host, 100).state;
}

function target(state, position) {
    return addTarget(state, position, {
        locomotion: { speed: attribute(1), halfBodyWidth: 0.1, steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 } },
        shiftable: { massLevel: attribute(1), restrictions: [], body: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 }, mass: 1, frictionFactor: 0 } },
        blockable: { volume: 1, restrictions: [] },
    }, { locomotion: { mode: "WALK" } });
}

test("Wild Mane S2 uses reduced radial force outside her facing sector", () => {
    const { state: initial, ref: host, p } = setup();
    const enemy = target(initial, [3.2, 0.4]);
    let state = activate(enemy.state, host);
    assert.deepEqual(host.get(state).range.tiles, p.skill.charge.range);
    state = advanceUntil(state, current => current.events.some(event => event.type === "DAMAGE"), 100);
    const velocity = enemy.ref.get(state).shiftable.unbalance?.velocity;
    assert.ok(velocity);
    const magnitude = 100 * 0.02 * state.definition.pushMultiplier / 30;
    assert.ok(Math.abs(velocity[0] - magnitude / Math.sqrt(5)) < 1e-9);
    assert.ok(Math.abs(velocity[1] - 2 * magnitude / Math.sqrt(5)) < 1e-9);
});

function guardDefinition() {
    return {
        id: "guard", hooks: Hooks.empty(),
        side: { value: "ALLY" }, profession: { base: "GUARD", sub: "DREADNOUGHT", extra: [] }, tags: { groups: [], filters: [] },
        vitality: vitality(100), occupancy: { slot: "OCCUPANT" },
        ownership: {},
        deployable: { placement: "MELEE", placementRestrictions: [], retreatRestrictions: [], refund: null },
    };
}
function deckSetup(overrides) {
    const p = build(overrides);
    const state = battle([], { initialCards: [
        { definition: createCard(p), unitDefinition: create(p) },
        { definition: createOperatorCard({ cost: 20, redeployTime: 70 }), unitDefinition: guardDefinition() },
    ], deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 } } });
    const wild = cards.all(state, player(state)).find(card => card.unitDefinition.id === "char_496_wildmn").ref;
    const guard = cards.all(state, player(state)).find(card => card.unitDefinition.id === "guard").ref;
    return { state, wild, guard, p };
}
function deploy(state, card, tilePosition) {
    return deployUnit(state, { card, tilePosition, direction: "RIGHT", quote: null });
}
test("Wild Mane talent discounts only in-hand guard cards up to five stacks, consumed only on next successful guard deployment", () => {
    const { state: initial, wild, guard } = deckSetup({ module: moduleX });
    let state = cards.setSelectionRestriction(initial, guard, {
        id: "test/excluded",
        group: null,
        value: { allows: (_, { purpose }) => purpose !== "IN_HAND" },
    });
    for (let count = 0; count <= 6; count++) {
        if (count === 1) {
            state = cards.removeSelectionRestriction(state, guard, "test/excluded");
        }
        const entered = deploy(state, wild, [0, 0]);
        assert.ok(entered.value);
        state = entered.state;
        assert.equal(cards.dp.resolveCost(state, guard.get(state)), 20 - Math.min(5, count));
        state = deployment.retreat(state, entered.value);
        state = advanceTo(state, state.tick + wild.get(state).supply.cooldown);
    }
    const before = account(state).dp.balance;
    const guardEntered = deploy(state, guard, [1, 0]);
    assert.ok(guardEntered.value);
    assert.equal(before - account(guardEntered.state).dp.balance, 15);
    assert.equal(cards.dp.resolveCost(guardEntered.state, guard.get(guardEntered.state)), 20);
});
