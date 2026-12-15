// Contract: [Strategist](../../../../../../../docs/content/operators/vanguard/strategist/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { advanceTo } from "../../../../helpers/scenario.js";
import { ally, deploy, price, setup } from "./scenario.js";

test("CSR-X skips excluded cards, discounts the leftmost cooling operator before sorting and fires only once", () => {
    const {
        state,
        owner,
        others: [excluded, cooling, cheaper],
    } = setup(1, [ally("excluded", 3), ally("cooling", 20), ally("cheaper", 5)], 1);
    const denied = cards.setSelectionRestriction(state, excluded, {
        id: "test/deny",
        group: null,
        value: { allows: (_, { purpose }) => purpose !== "IN_HAND" },
    });
    const first = deploy(denied, cooling);
    const host = deploy(retreat(first.state, first.value), owner);
    assert.equal(price(host.state, cooling), 26);
    assert.equal(price(host.state, cheaper), 5);
    const used = deploy(advanceTo(host.state, 120), cooling, [1, 0]);
    assert.equal(used.value.get(used.state).deployable.cost, 26);
    assert.equal(price(used.state, cooling), 30);
    const removed = retreat(used.state, host.value);
    const next = deploy(advanceTo(removed, removed.tick + owner.get(removed).supply.cooldown), owner);
    assert.equal(price(next.state, cheaper), 5);
});
