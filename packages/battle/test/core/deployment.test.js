// Contract: [deployment](../../../../docs/architecture/deployment.md).
import { attribute as defineAttribute, vitality as defineVitality } from "../helpers/attribute.js";
import { Hooks } from "../../dist/core/hook.js";
import * as effects from "../../dist/core/effect/index.js";
import { effectInitial } from "../helpers/effect.js";
import * as unitLifecycle from "../../dist/core/unit/hook.js";
import * as unitObservers from "../../dist/core/battle/unit-hook.js";
import test from "node:test";
import assert from "node:assert/strict";
import { battle, get, account as singleAccount, player } from "../helpers/battle.js";
import { spawn } from "../helpers/unit.js";
import * as deployment from "../../dist/core/battle/deployment/index.js";
import { step } from "../../dist/core/battle/index.js";
import * as deck from "../../dist/core/battle/deployment/deck/index.js";
import * as cards from "../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../dist/core/battle/deployment/deck/card/operations.js";
import { available } from "../../dist/core/lifetime/index.js";
import * as units from "../../dist/core/unit/index.js";
import * as deployable from "../../dist/core/unit/capability/deployable/index.js";
import { definition as skillDefinition } from "../helpers/skill.js";
import * as skills from "../../dist/core/unit/capability/skill/index.js";
import * as vitality from "../../dist/core/unit/capability/vitality/index.js";
import { hasOffense, resolveAttack } from "../../dist/core/unit/capability/offense/index.js";
import * as damage from "../../dist/core/battle/resource/hp/damage/index.js";
import * as modifier from "../../dist/core/common/modifier.js";
import { at } from "../../dist/core/battlefield/occupancy.js";
import { TICKS_PER_SECOND } from "../../dist/core/tick.js";

const operator = {
    id: "operator",
    hooks: Hooks.empty(),
    occupancy: { slot: "OCCUPANT" },
    ownership: {},
    deployable: { placement: "MELEE", placementRestrictions: [], retreatRestrictions: [], refund: { rate: 0.5, limit: "BASE_COST" } },
    vitality: defineVitality(100),
};

const commonCard = {
    dp: {
        parameters: cards.dp.create({ cost: 10, step: 0.5, maxMultiplier: 2 }),
    },
    slot: 1,
    supply: {
        consumption: 1,
        stock: 1,
        stockLimit: 1,
        activeLimit: 1,
        cooldown: 10,
    },
    deployment: cards.standardDeployment,
    deploymentRestrictions: [],
    selectionRestrictions: [],
    hooks: Hooks.empty(),
    initialize: (state) => ({ state, value: {} }),
};
const operatorCard = { ...commonCard, policy: "UNIQUE", dp: { ...commonCard.dp, increase: true } };
const account = {
    costCeiling: 99,
    dp: { initial: 50, min: 0, max: 99, recoveryInterval: null },
    slot: { limit: 3 },
};

const hidden = { allows: (_state, { purpose }) => purpose === "ELIGIBLE" };

function assertSelection(state, card, expected) {
    const self = card.get(state);
    assert.equal(cards.isEligible(state, self), expected);
    assert.equal(cards.isListed(state, self), expected);
    assert.equal(cards.isInHand(state, self), expected);
}

function assertRefOrder(actual, expected) {
    assert.equal(actual.length, expected.length);
    for (const [index, reference] of actual.entries()) {
        assert.equal(reference, expected[index]);
    }
}

test("Deck notifies once per registration, including nested additions, after identity and Lifetime are available", () => {
    let state = battle([], { deployment: account, initialCards: [] });
    const input = { definition: operatorCard, unitDefinition: operator };
    const notified = [];
    state = deck.setHook(state, player(state), deck.cardAdded, {
        id: "register", priority: 1,
        invoke(current, self) {
            const ref = cards.ref(self);
            assert.equal(ref.get(current), self);
            assert.equal([...deck.ordered(current, player(current))].at(-1), self);
            assert.equal(available(current, ref), true);
            current = deck.removeHook(current, player(current), deck.cardAdded, "cancelled");
            current = cards.setState(current, ref, { registered: true });
            if (self === first.value) current = cards.add(current, second.value);
            return { state: current, value: undefined };
        },
    });
    state = deck.setHook(state, player(state), deck.cardAdded, {
        id: "cancelled", priority: 0, invoke: () => assert.fail("removed listener"),
    });
    state = deck.setHook(state, player(state), deck.cardAdded, {
        id: "observe", priority: 0,
        invoke(current, self) {
            assert.equal(cards.ref(self).get(current).state.registered, true);
            notified.push(self);
            return { state: current, value: undefined };
        },
    });
    const first = cards.initialize(state, player(state), input);
    const second = cards.initialize(first.state, player(first.state), input);
    const firstRef = cards.ref(first.value);
    const secondRef = cards.ref(second.value);
    assert.notEqual(firstRef, secondRef);
    assert.equal(firstRef.get(second.state), undefined);
    assert.equal(available(second.state, firstRef), false);
    assert.equal(secondRef.get(second.state), undefined);
    assert.deepEqual([...deck.ordered(second.state, player(second.state))], []);

    assert.equal(cards.queryUnit(second.state, firstRef, () => assert.fail("unregistered Card")), undefined);
    assert.deepEqual(notified, []);

    state = cards.add(second.state, first.value);
    assert.equal(firstRef.get(state).state.registered, true);
    assert.equal(secondRef.get(state).state.registered, true);
    assert.throws(() => cards.add(state, first.value), RangeError);
    state = cards.setSelectionRestriction(state, firstRef, { id: "hide", group: null, value: hidden });
    assert.equal(cards.isInHand(state, firstRef.get(state)), false);
    state = deck.replace(state, cards.supply.setCooldown(cards.supply.consume(firstRef.get(state)), 5));
    assert.equal(notified.length, 2);
    assert.equal(notified[0], second.value);
    assert.equal(notified[1], first.value);
    assertRefOrder([...cards.all(state, player(state))].map(cards.ref), [firstRef, secondRef]);
    assertRefOrder([...deck.ordered(state, player(state))].map(cards.ref), [firstRef, secondRef]);
});

test("Deck uses the updated fees to sort and keeps the last order after the rule is cleared", () => {
    const input = (cost, adjustment) => {
        const contribution = { group: null, id: "tick-fee", value: cards.dp.create({ finalAddition: adjustment }) };
        return {
            definition: {
                ...operatorCard,
                dp: { ...operatorCard.dp, parameters: { ...operatorCard.dp.parameters, cost } },
                onTick: (state, self) =>
                    deck.replace(state, cards.dp.setCostContribution(self, contribution)),
            },
            unitDefinition: operator,
        };
    };
    let state = battle([], { deployment: account, initialCards: [input(5, 2), input(10, -4)] });
    const [first, second] = [...cards.all(state, player(state))].map(cards.ref);
    const ordered = (state) => [...deck.ordered(state, player(state))].map(cards.ref);
    const ordering = (state, left, right) =>
        cards.dp.resolveCost(state, left) - cards.dp.resolveCost(state, right);

    state = cards.setSelectionRestriction(state, second, { id: "hide", group: null, value: hidden });
    const listed = (state) => [...deck.ordered(state, player(state))].filter(self => cards.isListed(state, self)).map(cards.ref);
    state = deck.setOrdering(state, player(state), ordering);
    state = step(state, []);
    assertRefOrder(ordered(state), [second, first]);
    assertRefOrder([...cards.all(state, player(state))].map(cards.ref), [first, second]);

    assertRefOrder(listed(state), [first]);
    state = deck.sort(deck.setOrdering(state, player(state), () => 0), player(state));
    assertRefOrder(ordered(state), [second, first]);
    state = cards.removeSelectionRestriction(state, second, "hide");
    assertRefOrder(listed(state), [second, first]);
    state = deck.setOrdering(state, player(state), ordering);

    const surcharged = cards.dp.setCostContribution(second.get(state), {
        group: null,
        id: "surcharge",
        value: cards.dp.create({ finalAddition: 4 }),
    });
    state = deck.replace(state, surcharged);
    assertRefOrder(ordered(state), [second, first]);
    state = deck.setOrdering(state, player(state), null);
    state = step(state, []);
    assertRefOrder(ordered(state), [second, first]);

    state = deck.setOrdering(state, player(state), ordering);
    assertRefOrder(ordered(state), [second, first]);
    state = deck.sort(state, player(state));
    assertRefOrder(ordered(state), [first, second]);
});

test("different Card definitions can deploy the same Unit Definition used by an initial unit", () => {
    const discount = {
        ...operatorCard,
        dp: { ...operatorCard.dp, parameters: { ...operatorCard.dp.parameters, cost: 7 } },
        slot: 0,
    };
    let state = battle([
        { hooks: Hooks.empty(), definition: operator, position: [7, 0], initial: { occupancy: { direction: null, tile: [7, 0] } } },
    ], {
        deployment: account,
        initialCards: [
            { definition: operatorCard, unitDefinition: operator },
            { definition: discount, unitDefinition: operator },
        ],
    });
    const initial = get(state, 0);
    assert.equal(initial.deployable.card, null);
    assert.equal(deployment.cardForUnit(state, units.ref(initial)), null);
    assert.deepEqual(singleAccount(state).history, []);

    const [regular, discounted] = [...cards.all(state, player(state))];
    const observedHistory = [];
    const expectedHistory = [];

    state = unitObservers.setHook(state, unitObservers.entered, {
        priority: 0,
        id: "observe-deployment-history",
        invoke(current) {
            const record = singleAccount(current).history.at(-1);
            assertRefOrder(record.card.get(current).units, [record.unit]);
            observedHistory.push(record);
            return { state: current, value: undefined };
        },
    });

    for (const [card, tile] of [[discounted, [2, 1]], [regular, [2, 0]]]) {
        const reference = cards.ref(card);
        state = cards.deploy(state, { card: reference, tilePosition: tile, direction: null, quote: null });
        const unit = reference.get(state).units[0].get(state);
        assert.strictEqual(unit.definition, operator);
        assert.equal(unit.deployable.cost, card.definition.dp.parameters.cost);
        assert.equal(unit.deployable.slots, card.definition.slot);
        expectedHistory.push({ card: reference, unit: units.ref(unit) });
    }
    assert.equal(singleAccount(state).dp.balance, 33);
    for (const history of [observedHistory, singleAccount(state).history]) {
        assertRefOrder(history.map(({ card }) => card), expectedHistory.map(({ card }) => card));
        assertRefOrder(history.map(({ unit }) => unit), expectedHistory.map(({ unit }) => unit));
    }
});

function increaseHp(id, multiplier) {
    return vitality.setMaxHpContribution({ id, group: null, value: [modifier.create({ multiplier })] });
}

function hpBonus(id, multiplier, expectedHp) {
    return {
        id, priority: 0,
        accepts: (current, self) => self.ref.get(current).vitality.health.hp === expectedHp,
        invoke(current, self) {
            assert.equal(self.vitality.health.hp, 100);
            assert.equal(available(current, self.ref), true);
            assert.equal(at(current.battlefield, self.occupancy.tile).occupant, self.ref);
            const card = self.deployable.card;
            if (card !== null) {
                assert.equal(deployment.cardForUnit(current, self.ref), card);
                assertRefOrder(card.get(current).units, [self.ref]);
            }
            return { state: units.update(current, self.ref, increaseHp(id, multiplier)), value: undefined };
        },
    };
}

test("beforeDeploy consumes a one-shot bonus for nested queries but the deployment keeps its snapshot", () => {
    const health = (_state, self) => self.vitality.health.hp;
    const hooks = operatorCard.hooks.set(cards.beforeDeploy, {
        id: "consume", priority: 0,
        invoke(current, { card }, input) {
            assert.deepEqual(input.hooks.get(cards.unitInitHooks), []);
            assert.equal(card.get(current).supply.stock, 0);
            current = cards.removeHook(current, card, cards.unitInitHooks, "bonus");
            assert.equal(cards.queryUnit(current, card, health), 125);
            return { state: current, value: input };
        },
    }).set(cards.unitInitHooks, hpBonus("innate", 0.25, 100));
    const definition = { ...operatorCard, hooks };
    let state = battle([], { deployment: account, initialCards: [{ definition, unitDefinition: operator }] });
    const [card] = [...cards.all(state, player(state))].map(cards.ref);
    const request = { card, tilePosition: [0, 0], direction: null, quote: null };
    state = cards.setHook(state, card, cards.unitInitHooks, hpBonus("bonus", 0.1, 125));
    state = cards.setHook(state, card, cards.unitInitHooks, hpBonus("follow-up", 0.25, 150));
    state = cards.setHook(state, card, cards.unitInitHooks, hpBonus("bonus", 0.25, 125));
    assert.equal(cards.queryUnit(state, card, health), 175);
    const rejected = cards.deploy(state, { ...request, quote: { dp: 51, slots: 1, stock: 1 } });
    assert.equal(rejected, state);
    assert.equal(cards.queryUnit(rejected, card, health), 175);

    state = cards.deploy(rejected, request);
    const unit = card.get(state).units[0].get(state);
    assert.equal(unit.vitality.health.hp, 175);
    assert.equal(vitality.hpRatio(unit), 1);
    assert.deepEqual(unit.hooks.get(cards.unitInitHooks), []);
    assert.equal(cards.queryUnit(state, card, health), 125);
});

test("queryUnit samples a busy Card on a full map without entering or changing the next battle step", () => {
    const entered = [];
    const unitDefinition = { ...operator, hooks: operator.hooks.set(units.entered, {
        id: "local", priority: 0,
        invoke(current, self) {
            entered.push(self.vitality.health.hp);
            return { state: current, value: undefined };
        },
    }) };
    const definition = { ...operatorCard, hooks: operatorCard.hooks.set(cards.unitInitHooks, {
        id: "innate", priority: 0,
        invoke(current, self) {
            const change = increaseHp(`unit/${self.ref.id}`, 0.25);
            return { state: units.update(current, self.ref, change), value: undefined };
        },
    }) };
    let state = battle([], { rows: 1, columns: 1, deployment: account, initialCards: [{ definition, unitDefinition }] });
    const [card] = [...cards.all(state, player(state))].map(cards.ref);
    state = unitObservers.setHook(state, unitObservers.entered, {
        id: "global", priority: 0,
        invoke(current, self) {
            entered.push(self.vitality.health.hp);
            return { state: units.update(current, self.ref, increaseHp("global", 0.25)), value: undefined };
        },
    });
    const input = {
        definition: unitDefinition, hooks: Hooks.empty(), position: [0, 0],
        initial: { occupancy: { tile: [0, 0], direction: null } },
    };
    const created = units.initialize(state, input);
    assert.deepEqual(entered, []);
    units.add(created.state, created.value);
    assert.deepEqual(entered, [100, 125]);

    const placed = deployUnit(state, { card, tilePosition: [0, 0], direction: null, quote: null });
    state = deck.setHook(placed.state, player(placed.state), deck.cardAdded, {
        id: "unexpected", priority: 0, invoke: () => assert.fail("sampling added a Card"),
    });
    state = cards.setHook(state, card, cards.beforeDeploy, {
        id: "unexpected", priority: 0, invoke: () => assert.fail("sampling prepared a deployment"),
    });
    state = cards.setHook(state, card, cards.unitInitHooks, hpBonus(`card/${placed.value.id}`, 0.5, 125));
    const control = step(state, []);
    let calls = 0;
    for (let i = 0; i < 2; i++) {
        const sample = cards.queryUnit(state, card, (dummy, self) => {
            calls++;
            assert.equal(self.ref.get(dummy), self);
            assert.equal(dummy.deployments.size, 0);
            assert.equal(self.deployable.card, null);
            assert.equal(deployment.cardForUnit(dummy, self.ref), null);
            assert.equal(self.ownership.deployment, null);
            return [self.vitality.health.hp, vitality.resolveDefense(dummy, self)];
        });
        assert.deepEqual(sample, [175, 0]);
    }
    assert.equal(calls, 2);
    assert.equal(cards.queryUnit(state, card, (dummy, self) => hasOffense(self) ? resolveAttack(dummy, self) : null), null);
    assert.deepEqual(entered, [100, 125, 125, 150]);
    const next = step(state, []);
    assert.deepEqual(next.execution, control.execution);
    assert.deepEqual(next.events, control.events);
    assert.deepEqual(singleAccount(next), singleAccount(control));
    assert.deepEqual(card.get(next).supply, card.get(control).supply);
    assert.equal(placed.value.get(next).vitality.health.hp, 150);
});

test("removal during Card initialization skips remaining work and entry while keeping committed deployment", () => {
    const unexpected = { id: "unexpected", priority: 0, invoke: () => assert.fail("Unit already ended") };
    const unitDefinition = { ...operator, hooks: operator.hooks.set(units.entered, unexpected) };
    for (const last of [false, true]) {
        let hooks = operatorCard.hooks.set(cards.unitInitHooks, {
            id: "end", priority: 1,
            invoke: (current, self) => ({ state: units.remove(current, self.ref, { reason: "SCRIPT" }), value: undefined }),
        });
        if (!last) hooks = hooks.set(cards.unitInitHooks, unexpected);
        const definition = { ...operatorCard, hooks };
        let state = battle([], { deployment: account, initialCards: [{ definition, unitDefinition }] });
        state = unitObservers.setHook(state, unitObservers.entered, unexpected);
        const [card] = [...cards.all(state, player(state))].map(cards.ref);
        assert.equal(cards.queryUnit(state, card, unexpected.invoke), undefined);
        const placed = deployUnit(state, { card, tilePosition: [0, 0], direction: null, quote: null });
        assert.equal(placed.value.get(placed.state), undefined);
        assert.equal(deployment.cardForUnit(placed.state, placed.value), card);
        assert.equal(singleAccount(placed.state).dp.balance, 40);
        assert.deepEqual(card.get(placed.state).units, []);
    }
});

test("evaluation and deployment share a request, rejection spends nothing, and Card prepares Unit input after consumption", () => {
    const constructions = [];
    const preparations = [];
    const deployments = [];
    let entered = false;
    const definition = {
        ...operator,
        facing: { restrictions: [] },
        action: {
            speed: defineAttribute(100, 20),
            interval: defineAttribute(10),
            engagementAttack: null, definitions: [{
                id: "observe-construction",
                normalAttack: false,
                applyWay: "NONE",
                period: { type: "FIXED", ticks: 1 },
                initialize(current) {
                    assert.equal(preparations.length, 1);
                    constructions.push({
                        dp: singleAccount(current).dp.balance,
                        stock: card.get(current).supply.stock,
                        slots: singleAccount(current).slot.used,
                    });
                    return { state: current, value: {} };
                },
                prepare: state => ({ state, value: null }),
                onTick: state => state,
            }],
        },
    };
    let state = battle([], {
        deployment: account, initialCards: [
            {
                definition: {
                    ...operatorCard,
                    deploymentRestrictions: [{
                        id: "first-row", group: null,
                        value: { allows: (_, { request }) => request.tilePosition[1] === 0 },
                    }],
                },
                unitDefinition: definition,
            },
            { definition: operatorCard, unitDefinition: definition },
        ],
    });
    const [card, otherCard] = [...cards.all(state, player(state))].map(cards.ref);
    state = cards.setHook(state, otherCard, cards.beforeDeploy, {
        priority: 0,
        id: "before-deploy",
        invoke: () => assert.fail("another Card cannot prepare this deployment"),
    });
    state = cards.setHook(state, card, cards.beforeDeploy, {
        priority: 0,
        id: "before-deploy",
        invoke(current, request, input) {
            assert.equal(entered, false);
            assert.deepEqual(constructions, []);
            assert.equal(request.card, card);
            assert.equal(singleAccount(current).dp.balance, 40);
            assert.equal(card.get(current).supply.stock, 0);
            assert.equal(singleAccount(current).slot.used, 1);
            preparations.push(request);
            return {
                state: current,
                value: {
                    ...input,
                    hooks: input.hooks.set(unitLifecycle.entered, {
                        priority: 0,
                        id: "observe-consumption",
                        invoke: (current, self) => {
                            entered = true;
                            assert.equal(singleAccount(current).dp.balance, 40);
                            assert.equal(card.get(current).supply.stock, 0);
                            assert.equal(singleAccount(current).slot.used, 1);
                            assert.equal(units.ref(self).get(current).deployable.card, card);
                            return { state: current, value: undefined };
                        },
                    }).set(unitLifecycle.entered, {
                        priority: 0,
                        id: "observe-prepared-unit",
                        invoke(current, unit) {
                            assert.notEqual(unit.ref.get(current), undefined);
                            deployments.push({ id: unit.ref.id, tile: request.tilePosition });
                            return { state: current, value: undefined };
                        },
                    }),
                },
            };
        },
    });
    const request = { card, tilePosition: [2, 1], direction: "LEFT", quote: null };
    const invalid = { ...request, quote: { dp: -1, stock: 1, slots: 1 } };
    for (const operation of [cards.canDeploy, cards.deploy, deployUnit]) {
        assert.throws(() => operation(state, invalid), RangeError);
    }

    assert.equal(cards.deploy(state, request), state);
    assert.equal(deployUnit(state, request).value, null);
    const allowed = { ...request, tilePosition: [2, 0] };
    assert.equal(cards.canDeploy(state, allowed), true);
    const positions = cards.positions(state, card);
    assert.ok(positions.every(([, row]) => row === 0));
    assert.ok(positions.some(([column]) => column === 2));
    assert.deepEqual(cards.directions(state, card, allowed.tilePosition), [null, "UP", "RIGHT", "DOWN", "LEFT"]);
    assert.deepEqual(preparations, []);
    assert.deepEqual(constructions, []);

    state = cards.deploy(state, allowed);
    const unit = card.get(state).units[0];
    assert.deepEqual(preparations, [allowed]);
    assert.deepEqual(deployments, [{ id: unit.id, tile: [2, 0] }]);
    assert.deepEqual(constructions, [{ dp: 40, stock: 0, slots: 1 }]);
    assert.equal(entered, true);
    assert.equal(unit.get(state).occupancy.direction, "LEFT");
    assert.equal(unit.get(state).facing.direction, "LEFT");
});

test("a quoted unit placement can replace readiness while retaining supply, slot and site checks", () => {
    let state = battle([], {
        deployment: { ...account, dp: { ...account.dp, initial: 0 }, slot: { limit: 0 } },
        initialCards: [{ definition: operatorCard, unitDefinition: operator }],
    });
    const [card] = [...cards.all(state, player(state))].map(cards.ref);
    state = deck.replace(state, cards.supply.setCooldown(card.get(state), 5));
    const quote = { dp: null, stock: 0, slots: 0 };
    const request = { card, tilePosition: [2, 0], direction: null, quote };
    assert.equal(cards.deploy(state, request), state);
    assert.equal(deployUnit(state, request).value, null);
    const quoted = input => ({ ...input, quote: input.quote ?? quote });
    state = cards.setDeploymentContribution(state, card, "window", 1, {
        canDeploy: (current, input) => input.tilePosition[1] === 0 && cards.unitDeployment.canDeploy(current, quoted(input)),
        deploy: (current, input) => cards.unitDeployment.deploy(current, quoted(input)),
    });
    assert.equal(cards.deploy(state, { ...request, tilePosition: [2, 1] }), state);
    for (const extra of [{ stock: 2 }, { slots: 1 }, { dp: 1 }]) {
        assert.equal(cards.deploy(state, { ...request, quote: { ...quote, ...extra } }), state);
    }

    state = step(state, [{ type: "DEPLOY_UNIT", ref: card, tilePosition: request.tilePosition, direction: null }]);
    const [unit] = card.get(state).units;
    assert.equal(unit.get(state).deployable.cost, 10);
    assert.equal(unit.get(state).deployable.slots, 0);
    assert.equal(card.get(state).supply.stock, 1);
    assert.equal(cards.isInHand(state, card.get(state)), false);
});

const denyDeployment = { canDeploy: () => false, deploy: () => assert.fail("deployment denied") };

test("manual overrides compete as a pair and resolve again for each command", () => {
    let state = battle([], { deployment: account, initialCards: [{ definition: operatorCard, unitDefinition: operator }] });
    const [card] = [...cards.all(state, player(state))].map(cards.ref);
    const request = { card, tilePosition: [2, 0], direction: "LEFT", quote: null };
    const once = {
        canDeploy: (_, { direction, tilePosition: [x, y] }) => direction === "LEFT" && x === 2 && y === 0,
        deploy: current => cards.removeDeploymentContribution(current, card, "a"),
    };
    const next = {
        canDeploy: (_, { direction }) => direction === "RIGHT",
        deploy: current => cards.removeDeploymentContribution(current, card, "z"),
    };
    state = cards.setDeploymentContribution(state, card, "z", 1, next);
    state = cards.setDeploymentContribution(state, card, "a", 0, once);
    assert.equal(cards.deploy(state, request), state);
    state = cards.setDeploymentContribution(state, card, "a", 1, once);
    assert.deepEqual(cards.positions(state, card), [[2, 0]]);
    assert.deepEqual(cards.directions(state, card, [2, 0]), ["LEFT"]);
    const command = { type: "DEPLOY_UNIT", ref: card, tilePosition: [2, 0], direction: "LEFT" };
    const commands = [command, { ...command, direction: "RIGHT" }];
    const used = step(state, commands);
    assert.equal(cards.resolveDeployment(card.get(used)), cards.standardDeployment);
    assert.deepEqual(singleAccount(used).history, []);
    assert.equal(singleAccount(used).dp.balance, 50);
    assert.deepEqual(step(state, commands), used);
    assert.equal(singleAccount(step(used, [command])).history.length, 1);
});

test("a target action can change its card before Draw without creating a Unit or paying", () => {
    const definition = {
        ...commonCard, policy: "DEFAULT", slot: 0,
        supply: { ...commonCard.supply, consumption: 0, stock: 0 },
        hooks: Hooks.empty().set(cards.beforeDeploy, { id: "unexpected", priority: 0, invoke: () => assert.fail("unit preparation") }),
        deployment: {
            canDeploy(current, { card, direction, tilePosition }) {
                const self = card.get(current);
                return direction === null && cards.supply.isReady(self)
                    && deployment.dp.canPay(singleAccount(current).dp, cards.dp.resolveCost(current, self))
                    && at(current.battlefield, tilePosition)?.occupant != null;
            },
            deploy(current, { card, tilePosition }) {
                const target = at(current.battlefield, tilePosition).occupant;
                const marked = effects.install(current, target, {
                    id: "test/mark", group: null, initialize: () => ({}),
                    onInstall: state => cards.setState(state, card, { target }),
                }, effectInitial);
                return marked.value === null ? marked.state : cards.draw(marked.state, card, 0);
            },
        },
        initialize: current => ({ state: current, value: { target: null } }),
    };
    const tile = [2, 0];
    const initial = battle([], { deployment: account, initialCards: [{ definition, unitDefinition: operator }] });
    const [card] = [...cards.all(initial, player(initial))].map(cards.ref);
    const { state, ref } = spawn(initial, operator, tile, { occupancy: { tile, direction: null } });
    const request = { card, tilePosition: tile, direction: null, quote: null };
    assert.deepEqual(cards.directions(deployment.dp.modify(state, player(state), -41), card, tile), []);
    const ready = deployment.dp.modify(state, player(state), -40);
    assert.deepEqual(cards.directions(ready, card, tile), [null]);
    const immune = effects.setAdmissionRestriction(ready, ref, {
        id: "test/immune", group: null, value: { allows: () => false },
    });
    assert.equal(cards.canDeploy(immune, request), true);
    assert.equal(cards.deploy(immune, request), immune);
    const empty = units.remove(ready, ref, { reason: "SCRIPT" });
    assert.equal(cards.deploy(empty, request), empty);
    const replacement = spawn(empty, operator, tile, { occupancy: { tile, direction: null } });
    const used = cards.deploy(replacement.state, request);
    assert.equal(card.get(used).state.target, replacement.ref);
    assert.equal(card.get(used).supply.cooldown, 10);
    assert.equal(cards.deploy(used, request), used);
    assert.equal(singleAccount(used).dp.balance, 10);
    assert.equal(singleAccount(used).slot.used, 0);
    assert.deepEqual(singleAccount(used).history, []);
    assert.deepEqual(card.get(used).units, []);
});

test("external restrictions gate both manual overrides and explicit unit deployment", () => {
    let state = battle([], { deployment: account, initialCards: [{ definition: operatorCard, unitDefinition: operator }] });
    const [card] = [...cards.all(state, player(state))].map(cards.ref);
    const request = { card, tilePosition: [2, 0], direction: null, quote: null };
    const deny = { allows: () => false };
    const permit = { allows: () => true };
    state = cards.setDeploymentContribution(state, card, "window", 1, cards.unitDeployment);
    state = cards.setDeploymentRestriction(state, card, { id: "a", group: { id: "lock", priority: 1 }, value: permit });
    state = cards.setDeploymentRestriction(state, card, { id: "b", group: { id: "lock", priority: 2 }, value: deny });
    assert.equal(cards.deploy(state, request), state);
    assert.equal(deployUnit(state, request).value, null);
    state = cards.setDeploymentRestriction(state, card, { id: "b", group: { id: "lock", priority: 0 }, value: deny });
    assert.equal(cards.canDeploy(state, request), true);
    state = cards.setDeploymentRestriction(state, card, { id: "c", group: null, value: deny });
    assert.equal(cards.canDeploy(state, request), false);
    assert.equal(cards.canDeploy(cards.removeDeploymentRestriction(state, card, "c"), request), true);
});

test("listing and hand restrictions are independent and only hand restrictions gate normal deployment", () => {
    const input = (excludedPurpose) => ({
        unitDefinition: operator,
        definition: {
            ...operatorCard,
            selectionRestrictions: [{
                id: "exclude", group: null,
                value: { allows: (_state, { purpose }) => purpose !== excludedPurpose },
            }],
        },
    });
    const state = battle([], { deployment: account, initialCards: [input("IN_HAND"), input("LISTED")] });
    const ordered = [...deck.ordered(state, player(state))];
    const [excluded, unlisted] = ordered.map(cards.ref);
    assertRefOrder(ordered.filter(self => cards.isEligible(state, self)).map(cards.ref), [excluded, unlisted]);
    assertRefOrder(ordered.filter(self => cards.isListed(state, self)).map(cards.ref), [excluded]);
    assertRefOrder(ordered.filter(self => cards.isInHand(state, self)).map(cards.ref), [unlisted]);

    const request = { card: excluded, tilePosition: [2, 1], direction: null, quote: null };
    assert.equal(cards.canDeploy(state, request), false);
    assert.equal(unlisted.get(cards.deploy(state, { ...request, card: unlisted })).units.length, 1);
});

test("independent hiding sources gate manual overrides and free unit placement", () => {
    let state = battle([], {
        deployment: account,
        initialCards: [{ unitDefinition: operator, definition: {
            ...commonCard,
            policy: "DEFAULT",
            supply: { ...commonCard.supply, consumption: 0, stock: 0, cooldown: 0, activeLimit: null },
        } }],
    });
    const card = cards.ref([...cards.all(state, player(state))][0]);
    state = cards.setSelectionRestriction(state, card, {
        id: "a", group: null, value: { allows: () => false },
    });
    state = cards.setSelectionRestriction(state, card, { id: "a", group: null, value: hidden });
    state = cards.setSelectionRestriction(state, card, { id: "b", group: null, value: hidden });
    const onlyB = cards.removeSelectionRestriction(state, card, "a");
    assert.equal(cards.isInHand(onlyB, card.get(onlyB)), false);
    state = cards.removeSelectionRestriction(state, card, "b");
    assert.equal(cards.isEligible(state, card.get(state)), true);
    assert.equal(cards.isListed(state, card.get(state)), false);
    assert.equal(cards.isInHand(state, card.get(state)), false);
    const request = { card, tilePosition: [2, 1], direction: null, quote: null };
    assert.deepEqual(cards.positions(state, card), []);
    assert.equal(cards.canDeploy(state, request), false);
    state = cards.setDeploymentContribution(state, card, "override", 1, cards.unitDeployment);
    assert.equal(cards.deploy(state, request), state);
    assert.equal(deployUnit(state, request).value, null);
    state = cards.removeSelectionRestriction(state, card, "a");
    assertSelection(state, card, true);
    assert.equal(cards.canDeploy(state, request), true);
});

test("placement selects preplaced Deployable units independently of retreat and distinguishes NONE from absence", () => {
    const preplaced = (state, placement, tile) => spawn(state, {
        ...operator,
        deployable: {
            placement,
            placementRestrictions: [],
            retreatRestrictions: [{ id: "preplaced", group: null, value: { allows: () => false } }],
            refund: null,
        },
    }, tile, { occupancy: { direction: null, tile } });
    const melee = preplaced(battle(), "MELEE", [1, 0]);
    const none = preplaced(melee.state, "NONE", [2, 0]);
    const { state } = spawn(none.state, { id: "other", hooks: Hooks.empty() }, [3, 0]);
    assert.equal(deployable.canRetreat(state, melee.ref), false);
    const select = (values) => [...units.all(state)].filter(deployable.placement(values)).map(units.ref);
    assertRefOrder(select(["MELEE", "ALL"]), [melee.ref]);
    assertRefOrder(select(["NONE"]), [none.ref]);
});

test("a qualified custom retreat replaces both the default refund and terminal removal", () => {
    let retreats = 0;
    const tilePosition = [2, 1];
    const unitDefinition = {
        ...operator,
        deployable: {
            ...operator.deployable,
            retreat(state, host) {
                retreats++;
                return units.update(state, host, deployable.setRestriction("retreatRestrictions", {
                    id: "retreat-handled", group: null, value: { allows: () => false },
                }));
            },
        },
    };
    const initial = battle([], {
        deployment: account,
        initialCards: [{ definition: operatorCard, unitDefinition }],
    });
    const [card] = [...cards.all(initial, player(initial))].map(cards.ref);
    const deployed = deployUnit(initial, {
        card, tilePosition, direction: null, quote: null,
    });
    const host = deployed.value;
    const state = deployment.retreat(deployed.state, host);
    assert.equal(singleAccount(state).dp.balance, singleAccount(deployed.state).dp.balance);
    assert.equal(host.get(state).lifecycle, "ACTIVE");
    assert.equal(at(state.battlefield, tilePosition).occupant, host);
    assert.deepEqual(card.get(state).units, [host]);
    assert.equal(deployable.canRetreat(state, host), false);
    deployment.retreat(state, host);
    assert.equal(retreats, 1);
});

test("retreat refunds before removal, and death delays global slot release independently of Card recovery", () => {
    const tilePosition = [2, 1];
    const departures = [];
    const retreats = [];
    let state = battle([], {
        deployment: { ...account, slot: { limit: 1 } },
        initialCards: [
            {
                definition: operatorCard,
                unitDefinition: {
                    ...operator,
                    hooks: Hooks.empty()
                        .set(unitLifecycle.removing, {
                            priority: 0,
                            id: "observe-retreat-refund",
                            accepts: (_current, { reason }) => reason === "RETREAT",
                            invoke: (current, { unit }) => {
                                const card = unit.deployable.card.get(current);
                                retreats.push({
                                    dp: singleAccount(current).dp.balance,
                                    stage: card.dp.stage,
                                    stock: card.supply.stock,
                                    cooldown: card.supply.cooldown,
                                });
                                return { state: current, value: undefined };
                            },
                        })
                        .set(unitLifecycle.removed, {
                            priority: -1,
                            id: "observe-departure",
                            invoke: (current, { unit, reason }) => {
                                const card = unit.deployable.card.get(current);
                                departures.push({
                                    reason,
                                    dp: singleAccount(current).dp.balance,
                                    stage: card.dp.stage,
                                    stock: card.supply.stock,
                                    cooldown: card.supply.cooldown,
                                    slots: singleAccount(current).slot.used,
                                });
                                return { state: current, value: undefined };
                            },
                        }),
                },
            },
            { unitDefinition: operator, definition: operatorCard },
        ],
    });
    const [card, nextCard] = [...cards.all(state, player(state))].map(cards.ref);
    const first = deployUnit(state, { card, tilePosition, direction: null, quote: null });
    const firstUnit = first.value;
    assertRefOrder([...deck.ordered(first.state, player(first.state))].map(cards.ref), [card, nextCard]);
    state = deployment.retreat(first.state, firstUnit);
    assertRefOrder([...deck.ordered(state, player(state))].map(cards.ref), [card, nextCard]);
    assert.equal(first.value.get(state), undefined);
    assert.deepEqual(card.get(state).units, []);
    assert.deepEqual(retreats, [{ dp: 45, stage: 0, stock: 0, cooldown: 0 }]);
    assert.deepEqual(departures, [
        { reason: "RETREAT", dp: 45, stage: 1, stock: 1, cooldown: 10, slots: 0 },
    ]);

    const returning = { card, tilePosition, direction: null, quote: null };
    assertSelection(state, card, true);
    assert.equal(cards.canDeploy(state, returning), false);
    state = cards.setSelectionRestriction(state, card, { id: "hide", group: null, value: hidden });
    for (let elapsed = 0; elapsed < 10; elapsed++) {
        state = step(state, []);
    }
    state = cards.removeSelectionRestriction(state, card, "hide");
    const second = deployUnit(state, returning);
    assert.notEqual(second.value, null);
    state = second.state;
    assert.notEqual(second.value, first.value);
    const secondUnit = second.value;
    assert.equal(deployment.cardForUnit(state, firstUnit), card);
    assertRefOrder(card.get(state).units, [secondUnit]);
    assert.equal(singleAccount(state).dp.balance, 30);
    const request = {
        source: null,
        target: secondUnit,
        attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", attackHit: null, hitRecovery: true, killer: null, parameters: { type: "TRUE", attack: { power: 100, multiplier: 1, addition: 0 } },
    };
    state = damage.deal(state, request).state;
    assert.equal(second.value.get(state), undefined);
    assert.equal(at(state.battlefield, tilePosition)?.occupant ?? null, null);
    assert.equal(deployment.cardForUnit(state, secondUnit), card);
    assert.deepEqual(card.get(state).units, []);
    assert.deepEqual(departures[1], {
        reason: "DEATH", dp: 30, stage: 2, stock: 1, cooldown: 10, slots: 1,
    });

    const releasedAt = state.tick + TICKS_PER_SECOND;
    while (state.tick < releasedAt) {
        state = step(state, []);
    }
    const next = { card: nextCard, tilePosition, direction: null, quote: null };
    assert.equal(cards.deploy(state, next), state);

    const released = step(state, []);
    const adjusted = cards.dp.setCostContribution(card.get(released), {
        group: null,
        id: "next-deployment-cost",
        value: cards.dp.create({
            cost: 17, baseAddition: 4, maxMultiplier: -0.25, costScale: 0.75, finalAddition: -2,
        }),
    });
    const surcharged = deck.replace(released, adjusted);
    assert.equal(singleAccount(cards.deploy(surcharged, returning)).dp.balance, 11);
    const restored = deck.replace(surcharged, cards.dp.removeCostContribution(adjusted, "next-deployment-cost"));
    assert.equal(singleAccount(cards.deploy(restored, returning)).dp.balance, 10);

    const placedOnRelease = step(state, [{ direction: null, type: "DEPLOY_UNIT", ref: nextCard, tilePosition }]);
    assert.equal(singleAccount(placedOnRelease).history.at(-1)?.card, nextCard);
    assert.equal(singleAccount(placedOnRelease).slot.used, 1);
    assert.deepEqual(singleAccount(placedOnRelease).slot.pending, []);
});

test("slot limit contributions affect new deployments without changing occupied slots", () => {
    const { slot } = deployment;
    let state = battle([], {
        deployment: { ...account, slot: { limit: 1 } },
        initialCards: [1, 1, 1, 0].map(slots => ({
            unitDefinition: operator,
            definition: { ...operatorCard, slot: slots },
        })),
    });
    const requests = [...cards.all(state, player(state))].map((card, index) => ({
        card: cards.ref(card), tilePosition: [index + 1, 1], direction: null, quote: null,
    }));
    const [first, second, third, free] = requests;
    const occupied = deployUnit(state, first);
    assert.notEqual(occupied.value, null);
    state = occupied.state;
    assert.equal(cards.canDeploy(state, second), false);

    const bonus = { group: null, id: "extra-slot", value: modifier.create({ addition: 1 }) };
    state = slot.setLimitContribution(state, player(state), bonus);
    assert.equal(slot.remaining(state, player(state)), 1);
    const extra = deployUnit(state, second);
    assert.notEqual(extra.value, null);

    state = slot.removeLimitContribution(extra.state, player(extra.state), bonus.id);
    assert.equal(slot.remaining(state, player(state)), 0);
    assert.equal(singleAccount(state).slot.used, 2);
    assert.equal(cards.canDeploy(state, third), false);
    const withoutSlot = deployUnit(state, free);
    assert.notEqual(withoutSlot.value, null);
    assert.equal(singleAccount(withoutSlot.state).slot.used, 2);
});

test("an unlimited slot configuration remains unlimited with limit contributions", () => {
    const { slot } = deployment;
    const initial = battle([], {
        deployment: { ...account, slot: { limit: null } },
        initialCards: [{ unitDefinition: operator, definition: operatorCard }],
    });
    const state = slot.setLimitContribution(initial, player(initial), {
        group: null,
        id: "extra-slot",
        value: modifier.create({ addition: 1 }),
    });
    assert.equal(slot.resolveLimit(state, player(state)), null);
    assert.equal(slot.remaining(state, player(state)), null);
    const card = cards.ref([...cards.all(state, player(state))][0]);
    const deployed = deployUnit(state, { card, tilePosition: [2, 1], direction: null, quote: null });
    assert.notEqual(deployed.value, null);
    assert.equal(singleAccount(deployed.state).slot.used, 1);
});

test("special movement replaces the Unit on the same Card using current deployment facts and normal entered notifications", () => {
    const entered = [];
    const departures = [];
    let state = battle([], {
        deployment: { ...account, slot: { limit: 2 } },
        initialCards: [{
            definition: operatorCard,
            unitDefinition: {
                ...operator,
                hooks: Hooks.empty().set(unitLifecycle.removed, {
                    priority: 0,
                    id: "observe-movement",
                    invoke(current, { unit, reason }) {
                        departures.push({ unit: unit.ref, reason });
                        return { state: current, value: undefined };
                    },
                }),
            },
        }],
    });
    const card = cards.ref([...cards.all(state, player(state))][0]);
    state = unitObservers.setHook(state, unitObservers.entered, {
        priority: 0,
        id: "observe-redeployment",
        invoke(current, unit) {
            assertRefOrder(card.get(current).units, [unit.ref]);
            assert.equal(singleAccount(current).history.at(-1).unit, unit.ref);
            entered.push(unit.ref);
            return { state: current, value: undefined };
        },
    });
    state = cards.setDeploymentContribution(state, card, "window", 1, denyDeployment);
    const placed = deployUnit(state, {
        card, tilePosition: [2, 1], direction: "LEFT",
        quote: { dp: 8, stock: 1, slots: 2 },
    });
    const original = placed.value;
    assert.equal(original.get(placed.state).deployable.cost, 10);
    state = deck.replace(placed.state, cards.dp.setCostContribution(card.get(placed.state), {
        group: null, id: "new-cost", value: cards.dp.create({ baseAddition: 8 }),
    }));
    const lock = { id: "locked", group: null, value: { allows: () => false } };
    state = cards.setSelectionRestriction(state, card, lock);
    state = cards.setDeploymentRestriction(state, card, lock);
    assert.equal(deployment.canRedeploy(state, original, [3, 1], null, "SELF"), true);
    const moved = deployment.redeploy(state, original, [3, 1], null, "SELF");
    assert.notEqual(moved.value, null);
    assert.notEqual(moved.value, original);
    state = moved.state;
    assert.equal(original.get(state), undefined);
    assert.equal(at(state.battlefield, [2, 1])?.occupant ?? null, null);
    assert.deepEqual(moved.value.get(state).occupancy.tile, [3, 1]);
    assert.equal(moved.value.get(state).occupancy.direction, "LEFT");
    assert.equal(moved.value.get(state).deployable.cost, 18);
    assert.equal(moved.value.get(state).deployable.refund.limit, 18);
    assert.equal(moved.value.get(state).deployable.slots, 2);
    assert.deepEqual([card.get(state).dp.stage, card.get(state).supply.stock, card.get(state).supply.cooldown], [0, 0, 0]);

    assert.equal(deployment.canRedeploy(state, moved.value, [4, 1], "RIGHT", "EXTERNAL"), true);
    const movedAgain = deployment.redeploy(state, moved.value, [4, 1], "RIGHT", "EXTERNAL");
    assert.notEqual(movedAgain.value, null);
    assert.notEqual(movedAgain.value, moved.value);
    state = cards.removeSelectionRestriction(movedAgain.state, card, lock.id);
    state = cards.removeDeploymentRestriction(state, card, lock.id);
    assert.equal(moved.value.get(state), undefined);
    assert.equal(at(state.battlefield, [3, 1])?.occupant ?? null, null);
    assert.deepEqual(movedAgain.value.get(state).occupancy.tile, [4, 1]);
    assert.equal(movedAgain.value.get(state).occupancy.direction, "RIGHT");
    assert.equal(movedAgain.value.get(state).deployable.cost, 27);
    assert.equal(singleAccount(state).dp.balance, 42);
    assert.equal(singleAccount(state).slot.used, 2);
    assert.deepEqual(singleAccount(state).slot.pending, []);
    assert.deepEqual([card.get(state).dp.stage, card.get(state).supply.stock, card.get(state).supply.cooldown], [1, 1, 10]);
    assertSelection(state, card, false);
    assert.deepEqual(departures.map(({ reason }) => reason), ["REDEPLOY_SELF", "REDEPLOY_EXTERNAL"]);
    assertRefOrder(departures.map(({ unit }) => unit), [original, moved.value]);
    assertRefOrder(entered, [original, moved.value, movedAgain.value]);
    assertRefOrder(singleAccount(state).history.map(({ unit }) => unit), entered);
    assertRefOrder(singleAccount(state).history.map(({ card }) => card), [card, card, card]);
    assert.deepEqual(deployment.redeploy(state, original, [2, 1], null, "SELF"), { state, value: null });
});

test("cardless EXTERNAL movement preserves HP and SP ratios across capacity changes while SELF clears SP", () => {
    const tile = [1, 1];
    const { state: initial, ref } = spawn(battle(), {
        ...operator, skill: { definition: skillDefinition() },
    }, tile, { occupancy: { tile, direction: "LEFT" } });
    let state = units.update(initial, ref, increaseHp("double", 1));
    state = units.update(state, ref, skills.setSpContribution("cost", {
        id: "extra", group: null, value: [modifier.create({ addition: 1 })],
    }));
    state = damage.deal(state, {
        source: null, target: ref, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE",
        attackHit: null, hitRecovery: false, killer: null,
        parameters: { type: "TRUE", attack: { power: 50, multiplier: 1, addition: 0 } },
    }).state;
    assert.equal(ref.get(state).vitality.health.hp, 150);
    assert.equal(skills.resolveSpCapacity(state, ref.get(state)), 3);
    assert.equal(ref.get(state).skill.sp.value, 2);
    for (const kind of ["EXTERNAL", "SELF"]) {
        assert.equal(deployment.canRedeploy(state, ref, [2, 1], null, kind), true);
        const moved = deployment.redeploy(state, ref, [2, 1], null, kind);
        assert.equal(ref.get(moved.state), undefined);
        const unit = moved.value.get(moved.state);
        assert.equal(unit.deployable.card, null);
        assert.equal(at(moved.state.battlefield, [2, 1]).occupant, moved.value);
        assert.equal(unit.occupancy.direction, "LEFT");
        assert.equal(unit.vitality.health.hp, 75);
        assert.equal(unit.skill.sp.value, kind === "EXTERNAL" ? 1 : 0);
        assert.deepEqual(singleAccount(moved.state).history, []);
    }
});

test("rejected movement ends the old Unit and recycles its Card exactly once without refund", () => {
    for (const [kind, tilePosition] of [["SELF", [3, 1]], ["EXTERNAL", [4, 1]]]) {
        const initial = battle([
            { hooks: Hooks.empty(), definition: operator, position: [3, 1], initial: { occupancy: { direction: null, tile: [3, 1] } } },
        ], {
            deployment: { ...account, slot: { limit: 1 } },
            initialCards: [{ definition: operatorCard, unitDefinition: operator }],
        });
        const blocker = get(initial, 0).ref;
        const card = cards.ref([...cards.all(initial, player(initial))][0]);
        const placed = deployUnit(initial, { card, tilePosition: [2, 1], direction: null, quote: null });
        const restricted = units.update(placed.state, placed.value, deployable.setRestriction("placementRestrictions", {
            id: "no-external", group: null,
            value: { allows: (_, { redeployment }) => redeployment.kind !== "EXTERNAL" },
        }));
        assert.equal(deployment.canRedeploy(restricted, placed.value, [2, 1], null, "SELF"), true);
        assert.equal(deployment.canRedeploy(restricted, placed.value, tilePosition, null, kind), false);
        if (kind === "EXTERNAL") {
            const unlocked = units.update(restricted, placed.value, deployable.removeRestriction("placementRestrictions", "no-external"));
            assert.equal(deployment.canRedeploy(unlocked, placed.value, tilePosition, null, kind), true);
        }
        const moved = deployment.redeploy(restricted, placed.value, tilePosition, null, kind);
        assert.equal(moved.value, null);
        const state = moved.state;
        assert.equal(placed.value.get(state), undefined);
        assert.notEqual(blocker.get(state), undefined);
        assert.equal(at(state.battlefield, [2, 1])?.occupant ?? null, null);
        assert.deepEqual(card.get(state).units, []);
        assert.deepEqual([card.get(state).dp.stage, card.get(state).supply.stock, card.get(state).supply.cooldown], [1, 1, 10]);
        assert.equal(singleAccount(state).dp.balance, 40);
        assert.equal(singleAccount(state).slot.used, 0);
        assert.deepEqual(singleAccount(state).slot.pending, []);
        assertRefOrder(singleAccount(state).history.map(({ unit }) => unit), [placed.value]);
    }
});

test("scripts and expiry unlink without recycling or refund", () => {
    for (const reason of ["SCRIPT", "EXPIRED"]) {
        const initial = battle([], {
            deployment: account,
            initialCards: [{ definition: operatorCard, unitDefinition: operator }],
        });
        const card = cards.ref([...cards.all(initial, player(initial))][0]);
        const placed = deployUnit(initial, { card, tilePosition: [2, 1], direction: null, quote: null });
        const unit = placed.value;
        const removed = units.remove(placed.state, unit, { reason });
        const current = card.get(removed);
        assert.deepEqual(current.units, []);
        assert.equal(current.dp.stage, 0);
        assert.equal(current.supply.stock, 0);
        assert.equal(current.supply.cooldown, 0);
        assert.equal(singleAccount(removed).dp.balance, 40);
    }
});

test("default cards start cooldown even without stock consumption and only explicit recharge restores stock", () => {
    for (const consumption of [1, 0]) {
        const initial = battle([], {
            deployment: account,
            initialCards: [{
                unitDefinition: operator,
                definition: {
                    ...commonCard,
                    policy: "DEFAULT",
                    supply: { ...commonCard.supply, consumption, stock: consumption, cooldown: 2 },
                },
            }],
        });
        const card = cards.ref([...cards.all(initial, player(initial))][0]);
        const request = { card, tilePosition: [2, 1], direction: null, quote: null };
        const deployed = deployUnit(initial, request);
        assert.notEqual(deployed.value, null);
        const reference = deployed.value;
        assert.equal(card.get(deployed.state).supply.cooldown, 2);
        assert.equal(card.get(deployed.state).supply.stock, 0);
        let state = deployment.retreat(step(deployed.state, []), reference);
        assert.equal(card.get(state).supply.stock, 0);

        assert.equal(cards.supply.hasSupply(card.get(state)), consumption === 0);
        assertSelection(state, card, consumption === 0);
        if (consumption > 0) {
            state = deck.replace(state, cards.supply.recharge(card.get(state), 1));
            assertSelection(state, card, true);
        }
        assert.equal(cards.canDeploy(state, request), false);
        state = step(state, []);
        const redeployed = deployUnit(state, request);
        assert.notEqual(redeployed.value, null);
        assert.equal(card.get(redeployed.state).supply.stock, 0);
        assert.equal(card.get(redeployed.state).supply.cooldown, 2);
    }
});

test("queued recovery preserves the current interval and transfers at most one available share per Tick", () => {
    let observedStock;
    let state = battle([], {
        deployment: account,
        initialCards: [{
            unitDefinition: operator,
            definition: {
                ...commonCard,
                policy: "QUEUED",
                supply: {
                    ...commonCard.supply,
                    pending: 0,
                    stockLimit: 3,
                    activeLimit: null,
                    cooldown: 2,
                },
                initialize: current => ({ state: current, value: { samples: [] } }),
                onTick(current, self) {
                    observedStock = self.state.samples;
                    return current;
                },
            },
        }],
    });
    const card = cards.ref([...cards.all(state, player(state))][0]);
    state = cards.setHook(state, card, cards.tick, {
        id: "record-stock", priority: 0,
        invoke(current, self) {
            const samples = [...self.state.samples, self.supply.stock];
            return { state: cards.setState(current, card, { samples }), value: undefined };
        },
    });
    const assertSupply = (expected) => {
        const { stock, pending, cooldown } = card.get(state).supply;
        assert.deepEqual({ stock, pending, cooldown }, expected);
    };
    const first = deployUnit(state, { card, tilePosition: [2, 1], direction: null, quote: null });
    assert.notEqual(first.value, null);
    state = deployment.retreat(first.state, first.value);
    assertSupply({ stock: 0, pending: 1, cooldown: 2 });
    assertSelection(state, card, false);
    state = step(state, []);
    state = deck.replace(state, cards.supply.enqueue(card.get(state), 2));
    assertSupply({ stock: 0, pending: 3, cooldown: 1 });
    assert.throws(() => cards.supply.consume(card.get(state)), RangeError);

    const extended = cards.supply.setRedeployTimeContribution(card.get(state), {
        group: null,
        id: "recovery-duration",
        value: [modifier.create({ addition: 2 })],
    });
    state = deck.replace(state, cards.supply.setPaused(extended, true));
    state = step(step(state, []), []);
    assertSupply({ stock: 0, pending: 3, cooldown: 1 });
    state = deck.replace(state, cards.supply.setPaused(card.get(state), false));
    state = step(state, []);
    assertSupply({ stock: 1, pending: 2, cooldown: 4 });
    assertSelection(state, card, true);
    assert.deepEqual(observedStock, [0, 0, 0, 1]);

    const next = { card, tilePosition: [2, 1], direction: null, quote: null };
    const deployed = deployUnit(state, next);
    assert.notEqual(deployed.value, null);
    state = deployed.state;
    assertSupply({ stock: 0, pending: 2, cooldown: 4 });
    state = deck.replace(state, cards.supply.reduceCooldown(card.get(state), 2));
    assertSupply({ stock: 0, pending: 2, cooldown: 2 });
    state = deck.replace(state, cards.supply.setCooldown(card.get(state), 0));
    assertSupply({ stock: 0, pending: 2, cooldown: 0 });
    assert.equal(cards.canDeploy(state, { ...next, tilePosition: [3, 1] }), false);

    const shortened = cards.supply.setRedeployTimeContribution(card.get(state), {
        group: null,
        id: "recovery-duration",
        value: [modifier.create({ addition: -2 })],
    });
    state = deck.replace(state, shortened);
    state = step(state, []);
    assertSupply({ stock: 1, pending: 1, cooldown: 0 });
    state = step(state, []);
    assertSupply({ stock: 2, pending: 0, cooldown: 0 });
});

test("stock limit includes pending recovery and active limit only gates new deployments", () => {
    let state = battle([], {
        deployment: account,
        initialCards: [{
            unitDefinition: operator,
            definition: {
                ...commonCard,
                policy: "QUEUED",
                supply: {
                    ...commonCard.supply,
                    pending: 1,
                    stockLimit: 2,
                },
            },
        }],
    });
    const card = cards.ref([...cards.all(state, player(state))][0]);
    const first = deployUnit(state, { card, tilePosition: [2, 1], direction: null, quote: null });
    assert.notEqual(first.value, null);
    state = first.state;
    const stockBonus = { group: null, id: "extra-stock", value: modifier.create({ addition: 2 }) };
    const expanded = cards.supply.setStockLimitContribution(card.get(state), stockBonus);
    state = deck.replace(state, cards.supply.recharge(expanded, 4));
    assert.equal(card.get(state).supply.stock, 3);

    const truncated = cards.supply.removeStockLimitContribution(card.get(state), stockBonus.id);
    state = deck.replace(state, truncated);
    const { stock, pending, cooldown } = card.get(state).supply;
    assert.deepEqual({ stock, pending, cooldown }, { stock: 1, pending: 1, cooldown: 10 });

    const paused = cards.supply.setPaused(card.get(state), true);
    const depleted = cards.supply.setStockLimitContribution(paused, {
        group: null,
        id: "no-stock",
        value: modifier.create({ addition: -2 }),
    });
    const empty = depleted.supply;
    assert.deepEqual(
        [empty.stock, empty.pending, empty.cooldown, empty.paused],
        [0, 0, 0, false],
    );

    const request = { card, tilePosition: [3, 1], direction: null, quote: null };
    assertSelection(state, card, true);
    assert.equal(cards.canDeploy(state, request), false);
    const activeBonus = { group: null, id: "extra-active", value: modifier.create({ addition: 1 }) };
    const withActiveBonus = cards.supply.setActiveLimitContribution(card.get(state), activeBonus);
    state = deck.replace(state, withActiveBonus);
    const extra = deployUnit(state, request);
    assert.notEqual(extra.value, null);
    const restored = cards.supply.removeActiveLimitContribution(card.get(extra.state), activeBonus.id);
    state = deck.replace(extra.state, cards.supply.recharge(restored, 1));
    assertRefOrder(card.get(state).units, [first.value, extra.value]);
    const third = { card, tilePosition: [4, 1], direction: null, quote: null };
    assert.equal(cards.canDeploy(state, third), false);
});

test("natural DP recovery can fund deployment during the same battle step", () => {
    const initial = battle([], {
        deployment: { ...account, dp: { initial: 0, min: 0, max: 10, recoveryInterval: 2 } },
        initialCards: [{
            definition: {
                ...operatorCard,
                dp: { ...operatorCard.dp, parameters: { ...operatorCard.dp.parameters, cost: 1 } },
            },
            unitDefinition: operator,
        }],
    });
    const state = step(initial, []);
    const card = cards.ref([...cards.all(state, player(state))][0]);
    const tilePosition = [2, 1];
    const request = { card, tilePosition, direction: null, quote: null };
    assert.equal(cards.deploy(state, request), state);

    const deployed = step(state, [{ direction: null, type: "DEPLOY_UNIT", ref: card, tilePosition }]);
    assert.equal(singleAccount(deployed).history.at(-1)?.card, card);
    assert.equal(singleAccount(deployed).dp.balance, 0);
});

test("negative DP halves natural recovery, crossing zero keeps progress, and a full account banks none", () => {
    const { dp } = deployment;
    let state = battle([], {
        deployment: { ...account, dp: { initial: -2, min: -5, max: 3, recoveryInterval: 2 } },
        initialCards: [],
    });
    for (let tick = 0; tick < 3; tick++) {
        state = step(state, []);
    }
    assert.equal(singleAccount(state).dp.balance, -2);
    state = step(state, []);
    assert.equal(singleAccount(state).dp.balance, -1);

    state = step(step(state, []), []);
    assert.equal(singleAccount(state).dp.balance, -1);
    state = dp.modify(state, player(state), 2);
    assert.equal(singleAccount(state).dp.balance, 1);
    state = step(state, []);
    assert.equal(singleAccount(state).dp.balance, 2);

    state = dp.modify(state, player(state), 8);
    assert.equal(singleAccount(state).dp.balance, 3);
    state = step(step(state, []), []);
    const paid = dp.pay(state, player(state), 1);
    assert.equal(paid.value, true);
    state = step(paid.state, []);
    assert.equal(singleAccount(state).dp.balance, 2);
    assert.equal(singleAccount(step(state, [])).dp.balance, 3);
});

test("DP limits preserve excess unless clamped and payments honor the effective minimum", () => {
    const { dp } = deployment;
    let state = battle([], {
        deployment: { ...account, dp: { initial: 8, min: 0, max: 10, recoveryInterval: 2 } },
        initialCards: [],
    });
    const lowerMax = { group: null, id: "lower-limit", value: modifier.create({ addition: -4 }) };
    state = dp.setMaxContribution(state, player(state), lowerMax, false);
    assert.equal(dp.resolveMax(singleAccount(state).dp), 6);
    assert.equal(singleAccount(state).dp.balance, 8);
    state = step(step(state, []), []);
    assert.equal(singleAccount(state).dp.balance, 8);
    assert.equal(singleAccount(dp.modify(state, player(state), 1)).dp.balance, 8);
    assert.equal(singleAccount(dp.modify(state, player(state), -1)).dp.balance, 7);

    state = dp.setMaxContribution(state, player(state), lowerMax, true);
    assert.equal(singleAccount(state).dp.balance, 6);
    state = dp.setMaxContribution(
        state, player(state),
        { ...lowerMax, value: modifier.create({ addition: -3 }) },
        true,
    );
    assert.equal(dp.resolveMax(singleAccount(state).dp), 7);
    assert.equal(singleAccount(state).dp.balance, 6);
    state = dp.removeMaxContribution(state, player(state), lowerMax.id);
    assert.equal(dp.resolveMax(singleAccount(state).dp), 10);
    assert.equal(singleAccount(state).dp.balance, 6);

    const raised = dp.setMaxContribution(state, player(state), {
        group: null,
        id: "raise-limit",
        value: modifier.create({ addition: 2 }),
    }, false);
    assert.equal(dp.resolveMax(singleAccount(raised).dp), 12);
    assert.equal(singleAccount(dp.modify(raised, player(raised), 5)).dp.balance, 11);
    const atBaseMax = dp.modify(raised, player(raised), 4);
    assert.equal(singleAccount(step(step(atBaseMax, []), [])).dp.balance, 11);

    const lowerMin = { group: null, id: "allow-negative", value: modifier.create({ addition: -2 }) };
    state = dp.setMinContribution(state, player(state), lowerMin);
    assert.equal(dp.resolveMin(singleAccount(state).dp), -2);
    assert.deepEqual(dp.pay(state, player(state), 9), { state, value: false });
    const paid = dp.pay(state, player(state), 8);
    assert.equal(paid.value, true);
    assert.equal(singleAccount(paid.state).dp.balance, -2);
    state = dp.removeMinContribution(paid.state, player(paid.state), lowerMin.id);
    assert.equal(dp.resolveMin(singleAccount(state).dp), 0);
    assert.equal(singleAccount(state).dp.balance, 0);
});

test("changing and removing DP recovery speed contributions preserves accrued progress", () => {
    const { dp } = deployment;
    let state = battle([], {
        deployment: { ...account, dp: { initial: 0, min: 0, max: 10, recoveryInterval: 4 } },
        initialCards: [],
    });
    const slow = { group: null, id: "slow-recovery", value: modifier.create({ multiplier: -0.5 }) };
    state = step(state, []);
    state = dp.setRecoverySpeedContribution(state, player(state), slow);
    assert.equal(dp.resolveRecoverySpeed(singleAccount(state).dp), 1 / 8);
    state = step(state, []);
    state = dp.removeRecoverySpeedContribution(state, player(state), slow.id);
    assert.equal(dp.resolveRecoverySpeed(singleAccount(state).dp), 1 / 4);

    state = step(step(state, []), []);
    assert.equal(singleAccount(state).dp.balance, 0);
    assert.equal(singleAccount(step(state, [])).dp.balance, 1);
});
