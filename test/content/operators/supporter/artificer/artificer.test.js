// Contract: [Roberta](../../../../../docs/content/operators/supporter/artificer/roberta.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create, createCard } from "../../../../../dist/content/operators/supporter/artificer/roberta/unit.js";
import { resolve, tokenId } from "../../../../../dist/content/operators/supporter/artificer/roberta/parameters.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { battle } from "../../../../helpers/battle.js";

const base = { elite: 2, level: 70, potential: 5, trust: 100, skillIndex: 1, skillLevel: 10, module: null };
const module = { id: "uniequip_002_robrta", level: 3 };

function deploy(state, card, tile, direction = "RIGHT") {
    const result = cards.deploy(state, { card, tilePosition: tile, direction, quote: null, restrictions: [] });
    assert.ok(result.value);
    return result;
}

function setup(config = {}) {
    const p = resolve({ ...base, ...config }, tables);
    const initial = battle([], {
        initialCards: [{
            definition: createCard(p),
            unitDefinition: create(p),
        }],
        deployment: { costCeiling: 99, dp: { initial: 99, min: 0, max: 99, recoveryInterval: null }, slot: { limit: 1 } },
    });
    const ownerCard = cards.all(initial).find(card => card.unitDefinition.id === "char_484_robrta").ref;
    const { state, value: owner } = deploy(initial, ownerCard, [1, 0]);
    const machineCard = cards.all(state).find(card => card.unitDefinition.id === tokenId).ref;
    return { p, state, owner, ownerCard, machineCard };
}

test("CRA-X increases device stock limit and lowers its deployment cost without increasing initial stock or active limit", () => {
    const { state: initial, machineCard } = setup({ module });
    const before = machineCard.get(initial);
    assert.equal(before.supply.stock, 3);
    assert.equal(before.definition.supply.stockLimit, 4);
    assert.equal(before.definition.supply.activeLimit, 3);
    const deployed = deploy(initial, machineCard, [0, 0]);
    assert.equal(initial.deployment.dp.balance - deployed.state.deployment.dp.balance, 3);
});
