// Contract: [Gravel](../../../../../../../docs/content/operators/specialist/executor/gravel.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/specialist/executor/gravel/parameters.js";
import { create, createCard } from "../../../../../dist/content/operators/specialist/executor/gravel/unit.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import * as deployment from "../../../../../dist/core/battle/deployment/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { battle, account, player } from "../../../../helpers/battle.js";

const profile = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_gravel", level: 3 };

function findCard(state, id) {
    const card = cards.all(state, player(state)).find(card => card.unitDefinition.id === id);
    assert.ok(card);
    return cards.ref(card);
}
function deploy(state, card, tilePosition) {
    return deployUnit(state, { card, tilePosition, direction: "RIGHT", quote: null });
}

test("EXE-X refunds eighty percent of the actual deployment cost", () => {
    const config = resolve({ ...profile, module: moduleX }, tables);
    let state = battle([], {
        deployment: { costCeiling: 99, dp: { initial: 99, min: 0, max: 99, recoveryInterval: null }, slot: { limit: 4 } },
        initialCards: [{ definition: createCard(config), unitDefinition: create(config) }],
    });
    const gravel = findCard(state, "char_237_gravel");
    for (let round = 0; round < 2; round++) {
        const placed = deploy(state, gravel, [0, 0]);
        state = deployment.retreat(placed.state, placed.value);
        while (gravel.get(state).supply.cooldown > 0) state = step(state, []);
    }
    const placed = deploy(state, gravel, [0, 0]);
    const paid = placed.value.get(placed.state).deployable.cost;
    const before = account(placed.state).dp.balance;
    state = deployment.retreat(placed.state, placed.value);
    assert.equal(account(state).dp.balance - before, Math.floor(paid * 0.8));
    assert.ok(Math.floor(paid * 0.8) > config.attributes.cost);
});
