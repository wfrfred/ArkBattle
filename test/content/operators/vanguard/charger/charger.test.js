// Contract: [Content](../../../../../docs/content/operators/vanguard/charger/wild-mane.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/vanguard/charger/wild-mane/parameters.js";
import { create, createCard } from "../../../../../dist/content/operators/vanguard/charger/wild-mane/unit.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import * as deployment from "../../../../../dist/core/battle/deployment/index.js";
import { target as addTarget, advanceTo } from "../../../../helpers/scenario.js";
import { battle, emptyDeployment } from "../../../../helpers/battle.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const profile = { elite: 2, level: 70, trust: 100, potential: 1, skillIndex: 1, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_wildmn", level: 3 };
const build = (overrides = {}) => resolve({ ...profile, ...overrides }, tables);

function target(state, position) {
    return addTarget(state, position, {
        locomotion: { speed: attribute(1), halfBodyWidth: 0.1, steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 } },
        shiftable: { massLevel: attribute(1), restrictions: [], body: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 }, mass: 1, frictionFactor: 0 } },
        blockable: { volume: 1, restrictions: [] },
    }, { locomotion: { mode: "WALK" } });
}

function deckSetup(overrides) {
    const p = build(overrides);
    const state = battle([], { initialCards: [
        { definition: createCard(p), unitDefinition: create(p) },
    ], deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 } } });
    const wild = cards.all(state).find(card => card.unitDefinition.id === "char_496_wildmn").ref;
    return { state, wild, p };
}
function deploy(state, card, tilePosition) {
    return deployUnit(state, { card, tilePosition, direction: "RIGHT", quote: null });
}

test("CHG-X returns current cost and receives two DP for a credited enemy kill", () => {
    const { state: initial, wild, p } = deckSetup({ module: moduleX });
    const first = deploy(initial, wild, [0, 0]);
    let state = deployment.retreat(first.state, first.value);
    assert.equal(state.deployment.dp.balance, 99);
    state = advanceTo(state, state.tick + wild.get(state).supply.cooldown);
    const second = deploy(state, wild, [0, 0]);
    state = second.state;
    const enemy = addTarget(state, [3, 0], { vitality: vitality(1) });
    state = damage(enemy.state, { attackHit: null, source: second.value, target: enemy.ref, parameters: parameters(10, "TRUE") }).state;
    assert.equal(state.deployment.dp.balance, 99 - Math.floor(p.attributes.cost * 1.5) + 2);
    state = deployment.retreat(state, second.value);
    assert.equal(state.deployment.dp.balance, 99);
});
