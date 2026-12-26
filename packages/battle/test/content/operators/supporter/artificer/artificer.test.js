// Contract: [工匠](../../../../../../../docs/content/operators/supporter/artificer/README.md).
import { account } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import * as robertaUnit from "../../../../../dist/content/operators/supporter/artificer/roberta/unit.js";
import * as robertaParameters from "../../../../../dist/content/operators/supporter/artificer/roberta/parameters.js";
import * as catherineUnit from "../../../../../dist/content/operators/supporter/artificer/catherine/unit.js";
import * as catherineParameters from "../../../../../dist/content/operators/supporter/artificer/catherine/parameters.js";
import * as stainlessUnit from "../../../../../dist/content/operators/supporter/artificer/stainless/unit.js";
import * as stainlessParameters from "../../../../../dist/content/operators/supporter/artificer/stainless/parameters.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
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
    assert.equal(account(initial).dp.balance - account(deployed.state).dp.balance, 3);
});

test("Owner departure removes machines but preserves unselectable stock until the same card refreshes on reentry", () => {
    const { initial: opening, state: initial, owner, deviceCard, ownerCard } = setup(robertaParameters, robertaUnit, { module }, [1, 0]);
    assert.equal(deviceCard.get(opening).supply.stock, 0);
    assert.equal(cards.isEligible(opening, deviceCard.get(opening)), false);
    const placed = deploy(initial, deviceCard, [0, 0]);
    let state = remove(placed.state, owner, { reason: "RETREAT" });
    assert.equal(placed.value.get(state), undefined);
    const remaining = deviceCard.get(state);
    assert.equal(remaining.supply.stock, 2);
    assert.equal(cards.isEligible(state, remaining), false);
    assert.equal(cards.isListed(state, remaining), false);
    assert.equal(cards.isInHand(state, remaining), false);

    const request = { card: deviceCard, tilePosition: [0, 0], direction: "RIGHT", quote: null };
    state = waitForCooldown(state, deviceCard);
    assert.equal(cards.canDeploy(state, request), false);
    assert.equal(cards.deploy(state, request), state);
    state = waitForCooldown(state, ownerCard);
    state = deploy(state, ownerCard, [1, 0]).state;
    const refreshed = deviceCard.get(state);
    assert.equal(refreshed.supply.stock, 3);
    assert.equal(cards.isEligible(state, refreshed), true);
    assert.equal(cards.isListed(state, refreshed), true);
    assert.equal(cards.isInHand(state, refreshed), true);
    assert.equal(cards.canDeploy(state, request), true);
});

test("Catherine starts with four CRA-X devices but cooldown and the two-device limit still apply without withdrawal refunds", () => {
    const { state: initial, deviceCard } = setup(catherineParameters, catherineUnit, {
        module: { id: "uniequip_002_cathy", level: 1 },
    }, [1, 0]);
    assert.equal(deviceCard.get(initial).supply.stock, 4);
    const request = tilePosition => ({ card: deviceCard, tilePosition, direction: "RIGHT", quote: null });
    const first = deploy(initial, deviceCard, [2, 0]);
    assert.equal(account(first.state).slot.used, 1);
    assert.equal(cards.canDeploy(first.state, request([4, 0])), false);
    let state = waitForCooldown(first.state, deviceCard);
    const second = deploy(state, deviceCard, [4, 0]);
    state = waitForCooldown(second.state, deviceCard);
    assert.equal(deviceCard.get(state).supply.stock, 2);
    assert.equal(cards.isInHand(state, deviceCard.get(state)), true);
    assert.equal(cards.canDeploy(state, request([6, 0])), false);
    assert.equal(cards.deploy(state, request([6, 0])), state);
    const balance = account(state).dp.balance;
    state = remove(state, first.value, { reason: "RETREAT" });
    assert.equal(account(state).dp.balance, balance);
    assert.equal(deviceCard.get(state).supply.stock, 2);
    assert.equal(cards.canDeploy(state, request([6, 0])), true);
});

function waitForCooldown(state, ref) {
    return advanceTo(state, state.tick + ref.get(state).supply.cooldown);
}

test("CRA-Y uses the selected device cooldown and keeps stock separate from active capacity", () => {
    const { state, deviceCard } = setup(stainlessParameters, stainlessUnit, {
        skillIndex: 2, module: { id: "uniequip_003_ironmn", level: 1 },
    }, [0, 0]);
    const first = deploy(state, deviceCard, [2, 0]);
    assert.equal(account(first.state).dp.balance, account(state).dp.balance - 10);
    assert.equal(deviceCard.get(first.state).supply.cooldown, 300);
    const second = deploy(waitForCooldown(first.state, deviceCard), deviceCard, [4, 0]);
    const ready = waitForCooldown(second.state, deviceCard);
    assert.equal(deviceCard.get(ready).supply.stock, 1);
    assert.equal(cards.canDeploy(ready, { card: deviceCard, tilePosition: [6, 0], direction: "RIGHT", quote: null }), false);
});
