// Contract: [deployment](../../../../docs/architecture/deployment.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, emptyDeployment } from "../helpers/battle.js";
import { createCardDefinition } from "../helpers/deployable.js";
import { advanceTo } from "../helpers/scenario.js";
import { cardForUnit, retreat } from "../../dist/core/battle/deployment/index.js";
import * as cards from "../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../dist/core/battle/deployment/deck/card/operations.js";
import { Hooks } from "../../dist/core/hook.js";
import { TICKS_PER_SECOND } from "../../dist/core/tick.js";
import { all, entered, remove } from "../../dist/core/unit/index.js";
import { deploymentOf, sameDeployment } from "../../dist/core/unit/capability/classification/index.js";

const operator = {
    id: "operator", hooks: Hooks.empty(), ownership: {}, occupancy: { slot: "OCCUPANT" },
    deployable: { placement: "MELEE", placementRestrictions: [], retreatRestrictions: [], refund: { rate: 0.5, limit: "BASE_COST" } },
};
const card = { definition: createCardDefinition({ cost: 10, slots: 1 }), unitDefinition: operator };

function account(id, overrides = {}) {
    return {
        ...emptyDeployment, id, dp: { ...emptyDeployment.dp, initial: 30 }, slot: { limit: 1 },
        initialCards: [{ card, associatedCards: [] }], initialEffects: [], initialUnits: [], ...overrides,
    };
}

function deploy(state, card, x) {
    return deployUnit(state, { card, tilePosition: [x, 0], direction: "RIGHT", quote: null });
}

test("one definition supports owned placement, unowned placement and isolated card sampling", () => {
    const observations = [];
    const record = (id) => ({
        id, priority: 0,
        invoke(state, unit) {
            observations.push([id, deploymentOf(unit)?.id ?? null]);
            return { state, value: undefined };
        },
    });
    const definition = { ...operator, hooks: Hooks.empty().set(entered, record("entered")) };
    const preset = (x) => ({
        definition, position: [x, 0], hooks: Hooks.empty(),
        initial: { occupancy: { tile: [x, 0], direction: "RIGHT" } },
    });
    const sampled = {
        unitDefinition: definition,
        definition: createCardDefinition({ hooks: Hooks.empty().set(cards.unitInitHooks, record("init")) }),
    };
    const initialCards = [{ card: sampled, associatedCards: [] }];
    const state = battle([preset(0)], {
        deployments: [account("a", { initialUnits: [preset(1)] }), account("b", { initialCards })],
    });
    const [, b] = state.deployments.keys();
    const [ref] = cards.all(state, b).map(cards.ref);
    const [unowned, owned] = all(state);
    const placed = deploy(state, ref, 2);
    assert.equal(sameDeployment(owned, placed.value.get(placed.state)), false);
    assert.equal(cards.queryUnit(state, ref, (_, sample) => sameDeployment(sample, unowned)), false);
    assert.deepEqual(observations, [
        ["entered", null], ["entered", "a"], ["init", "b"], ["entered", "b"], ["init", null],
    ]);
});

test("same-name cards share occupancy but pay, refund and release slots in their own accounts", () => {
    const state = battle([], { deployments: [account("a", { costCeiling: 6 }), account("b")] });
    const [a, b] = state.deployments.keys();
    const [left] = cards.all(state, a).map(cards.ref);
    const [right] = cards.all(state, b).map(cards.ref);
    const first = deploy(state, left, 0);
    assert.equal(deploy(first.state, right, 0).value, null);
    const second = deploy(first.state, right, 1);
    const gone = remove(second.state, first.value, { reason: "DEATH", killer: null });
    const returned = retreat(gone, second.value);
    assert.deepEqual([a.get(returned).dp.balance, b.get(returned).dp.balance], [24, 25]);
    assert.equal(deploy(returned, left, 0).value, null);
    const next = deploy(advanceTo(returned, TICKS_PER_SECOND + 1), left, 0);
    assert.ok(next.value);
    assert.equal(cardForUnit(next.state, first.value), left);
    assert.equal(cardForUnit(next.state, second.value), right);
});

test("the deck phase freezes all candidates before any card ticks and precedes DP recovery", () => {
    const observed = [];
    const observe = {
        ...card,
        definition: createCardDefinition({
            onTick(state) {
                observed.push(a.get(state).dp.balance);
                return state;
            },
        }),
    };
    const add = {
        ...card,
        definition: createCardDefinition({
            onTick(state) {
                const next = cards.initialize(state, b, observe);
                return cards.add(next.state, next.value);
            },
        }),
    };
    const state = battle([], { deployments: [
        account("a", {
            dp: { ...emptyDeployment.dp, recoveryInterval: 1 },
            initialCards: [{ card: add, associatedCards: [] }],
        }),
        account("b", { initialCards: [{ card: observe, associatedCards: [] }] }),
    ] });
    const [a, b] = state.deployments.keys();
    advanceTo(state, 2);
    assert.deepEqual(observed, [0, 1, 1]);
});
