// Contract: [冲锋手](../../../../../../../docs/content/operators/vanguard/charger/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/vanguard/charger/wild-mane/parameters.js";
import { create, createCard } from "../../../../../dist/content/operators/vanguard/charger/wild-mane/unit.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { target, advanceTo } from "../../../../helpers/scenario.js";
import { battle, emptyDeployment, account, player } from "../../../../helpers/battle.js";
import { vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const profile = { elite: 2, level: 70, trust: 100, potential: 1, skillIndex: 1, skillLevel: 10 };
const moduleX = { id: "uniequip_002_wildmn", level: 3 };

function redeploy(module) {
    const p = resolve({ ...profile, module }, tables);
    const initial = battle([], { initialCards: [
        { definition: createCard(p), unitDefinition: create(p) },
    ], deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 80 } } });
    const [wild] = cards.all(initial, player(initial));
    const request = { card: wild.ref, tilePosition: [0, 0], direction: "RIGHT", quote: null };
    const first = deployUnit(initial, request);
    const withdrawn = retreat(first.state, first.value);
    assert.equal(account(withdrawn).dp.balance, account(initial).dp.balance);
    const ready = advanceTo(withdrawn, withdrawn.tick + wild.ref.get(withdrawn).supply.cooldown);
    const second = deployUnit(ready, request);
    const paid = account(ready).dp.balance - account(second.state).dp.balance;
    assert.ok(paid > p.attributes.cost);
    return { state: second.state, ref: second.value, paid, baseCost: p.attributes.cost };
}

test("A Charger without a module refunds only the base cost after redeployment", () => {
    const { state, ref, baseCost } = redeploy(null);
    const withdrawn = retreat(state, ref);
    assert.equal(account(withdrawn).dp.balance - account(state).dp.balance, baseCost);
});

test("CHG-X returns the full redeployment cost and receives two DP for a credited enemy kill", () => {
    const { state, ref, paid } = redeploy(moduleX);
    const enemy = target(state, [3, 0], { vitality: vitality(1) });
    const killed = damage(enemy.state, { attackHit: null, source: ref, target: enemy.ref, parameters: parameters(10, "TRUE") }).state;
    assert.equal(account(killed).dp.balance - account(state).dp.balance, 2);
    const withdrawn = retreat(killed, ref);
    assert.equal(account(withdrawn).dp.balance - account(killed).dp.balance, paid);
});
