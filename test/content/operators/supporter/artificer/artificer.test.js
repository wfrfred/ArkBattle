// Contract: [Roberta](../../../../../docs/content/operators/supporter/artificer/roberta.md) and [Catherine](../../../../../docs/content/operators/supporter/artificer/catherine.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as robertaUnit from "../../../../../dist/content/operators/supporter/artificer/roberta/unit.js";
import * as robertaParameters from "../../../../../dist/content/operators/supporter/artificer/roberta/parameters.js";
import * as catherineUnit from "../../../../../dist/content/operators/supporter/artificer/catherine/unit.js";
import * as catherineParameters from "../../../../../dist/content/operators/supporter/artificer/catherine/parameters.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { contains } from "../../../../../dist/core/battle/deployment/deck/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { advanceTo } from "../../../../helpers/scenario.js";
import { deploy, setup } from "./scenario.js";

const module = { id: "uniequip_002_robrta", level: 3 };

test("CRA-X increases device stock limit and lowers its deployment cost without increasing initial stock or active limit", () => {
    const { state: initial, deviceCard } = setup(robertaParameters, robertaUnit, { module }, [1, 0]);
    const before = deviceCard.get(initial);
    assert.equal(before.supply.stock, 3);
    assert.equal(before.definition.supply.stockLimit, 4);
    assert.equal(before.definition.supply.activeLimit, 3);
    const deployed = deploy(initial, deviceCard, [0, 0]);
    assert.equal(initial.deployment.dp.balance - deployed.state.deployment.dp.balance, 3);
});

test("Owner departure clears machines and disables their supply until her next deployment", () => {
    const { state: initial, owner, deviceCard, ownerCard } = setup(robertaParameters, robertaUnit, {}, [1, 0]);
    const placed = deploy(initial, deviceCard, [0, 0]);
    let state = placed.state;
    assert.equal(deviceCard.get(state).supply.stock, 2);
    state = remove(state, owner, { reason: "RETREAT" });
    assert.equal(placed.value.get(state), undefined);
    assert.equal(deviceCard.get(state).supply.stock, 2);
    assert.equal(contains(state, deviceCard), false);
    assert.equal(cards.canDeploy(state, { card: deviceCard, tilePosition: [0, 0], direction: "RIGHT", restrictions: [], quote: null }), false);
    state = waitForCooldown(state, ownerCard);
    state = deploy(state, ownerCard, [1, 0]).state;
    assert.equal(deviceCard.get(state).supply.stock, 3);
    assert.equal(contains(state, deviceCard), true);
});

test("Finite device supply consumes stock, enforces deployment cooldown and active limit, and does not refund or recharge on withdrawal", () => {
    const { state: initial, deviceCard } = setup(catherineParameters, catherineUnit, {}, [1, 0]);
    const request = tilePosition => ({ card: deviceCard, tilePosition, direction: "RIGHT", quote: null, restrictions: [] });
    const first = deploy(initial, deviceCard, [2, 0]);
    assert.equal(deviceCard.get(first.state).supply.stock, 2);
    assert.equal(first.state.deployment.slot.used, 1);
    assert.equal(cards.canDeploy(first.state, request([4, 0])), false);
    let state = waitForCooldown(first.state, deviceCard);
    const second = deploy(state, deviceCard, [4, 0]);
    state = waitForCooldown(second.state, deviceCard);
    assert.equal(deviceCard.get(state).supply.stock, 1);
    assert.equal(cards.canDeploy(state, request([6, 0])), false);
    const balance = state.deployment.dp.balance;
    state = remove(state, first.value, { reason: "RETREAT" });
    assert.equal(state.deployment.dp.balance, balance);
    assert.equal(deviceCard.get(state).supply.stock, 1);
    assert.equal(cards.canDeploy(state, request([6, 0])), true);
    const third = deploy(state, deviceCard, [6, 0]);
    assert.equal(deviceCard.get(third.state).supply.stock, 0);
});

function waitForCooldown(state, ref) {
    return advanceTo(state, state.tick + ref.get(state).supply.cooldown);
}
