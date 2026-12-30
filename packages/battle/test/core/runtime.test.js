// Contract: [ARCHITECTURE](../../../../docs/architecture/ARCHITECTURE.md#战斗状态的层级).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get, account as singleAccount, player } from "../helpers/battle.js";
import { Hooks } from "../../dist/core/hook.js";
import * as units from "../../dist/core/unit/index.js";
import * as effects from "../../dist/core/effect/index.js";
import { step } from "../../dist/core/battle/index.js";
import { dp } from "../../dist/core/battle/deployment/index.js";
import * as cards from "../../dist/core/battle/deployment/deck/card/index.js";
import * as skills from "../../dist/core/unit/capability/skill/index.js";
import { battleEffectInitial } from "../helpers/effect.js";

const account = {
    costCeiling: 99,
    dp: { initial: 20, min: 0, max: 99, recoveryInterval: null },
    slot: { limit: 1 },
};
const cardDefinition = {
    policy: "UNIQUE",
    dp: { parameters: cards.dp.create({ cost: 5 }), increase: false },
    slot: 1,
    supply: {
        consumption: 1, stock: 1, stockLimit: 1, activeLimit: 1, cooldown: 0,
    },
    deployment: cards.standardDeployment, deploymentRestrictions: [],
    selectionRestrictions: [], hooks: Hooks.empty(),
    initialize: (current) => ({ state: current, value: {} }),
};

test("initial and scheduled entry see registered battle facts and preserve their resource operations", () => {
    const entered = [];
    const controller = {
        id: "controller",
        group: null,
        initialize: () => ({}),
        onInstall(current) {
            const [main, first, second] = cards.all(current, player(current));
            assert.deepEqual([first.unitDefinition.id, second.unitDefinition.id], ["first", "second"]);
            assert.equal(first.owner.reference, main.ref);
            assert.equal(second.owner.reference, main.ref);
            entered.push("controller");
            return current;
        },
    };
    const plan = {
        startPosition: [5, 0],
        destination: { type: "EXIT", position: [6, 0], requireFinish: true },
        checkpoints: [{ type: "WAIT", anchor: "ENTER", tick: 30, timer: null }],
    };
    const scheduled = {
        id: "scheduled",
        route: { alwaysCheckCurrentPoint: true },
        locomotion: { speed: { default: 0, min: 0, max: null }, halfBodyWidth: 0, steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } },
        hooks: Hooks.empty().set(units.entered, {
            priority: 0,
            id: "observe-birth",
            invoke(current, self) {
                assert.equal(self.ref.get(current).definition.id, "scheduled");
                assert.equal(singleAccount(current).dp.balance, 22);
                entered.push(self.definition.id);
                return { state: dp.modify(current, player(current), 3), value: undefined };
            },
        }),
    };
    const initial = {
        id: "initial",
        hooks: Hooks.empty().set(units.entered, {
            priority: 0,
            id: "observe-initialization",
            invoke(current, self) {
                assert.equal(current.schedule.definition.waves.length, 1);
                assert.equal(singleAccount(current).dp.balance, 20);
                assert.equal(self.ref.get(current).definition, initial);
                const globalEffect = effects.forHost(current, null).find(({ definition }) => definition === controller);
                assert.equal(globalEffect?.lifecycle, "ACTIVE");
                entered.push(self.definition.id);
                return { state: dp.modify(current, player(current), 2), value: undefined };
            },
        }),
    };
    const following = {
        id: "following",
        hooks: Hooks.empty().set(units.entered, {
            priority: 0,
            id: "observe-previous-initial-unit",
            invoke(current, self) {
                assert.equal(singleAccount(current).dp.balance, 22);
                assert.equal(get(current, 0).definition, initial);
                entered.push(self.definition.id);
                return { state: current, value: undefined };
            },
        }),
    };
    const reserve = {
        definition: cardDefinition,
        unitDefinition: {
            id: "reserve", hooks: Hooks.empty(),
            occupancy: { slot: "OCCUPANT" },
            ownership: {},
            deployable: { placement: "MELEE", placementRestrictions: [], retreatRestrictions: [], refund: null },
        },
    };
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: initial, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: following, position: [1, 0] },
    ], {
        deployment: account, initialCards: [{
            card: reserve,
            associatedCards: ["first", "second"].map(id => ({
                ...reserve, unitDefinition: { ...reserve.unitDefinition, id },
            })),
        }],
        initialEffects: [{ ...battleEffectInitial, definition: controller }],
        schedule: { waves: [{
            preDelayTicks: 0, postDelayTicks: 0, maxWaitingTicks: null,
            fragments: [{ preDelayTicks: 0, entries: [{
                atTick: 0, order: 0, definition: scheduled, plan, mode: "WALK", offset: [0, 0],
                randomRange: [0, 0], wait: "WAVE", statistics: null, lifePointLoss: 0,
            }] }],
        }], branches: {} },
    });
    assert.equal(singleAccount(state).dp.balance, 22);
    state = step(state, []);
    assert.deepEqual(entered, ["controller", "initial", "following", "scheduled"]);
    assert.equal(singleAccount(state).dp.balance, 25);
});

test("Tick phases publish their resource operations and failures preserve the input", () => {
    const failure = new Error("content failed");
    let fail = false;
    let interrupted;
    const operator = {
        id: "operator",
        occupancy: { slot: "OCCUPANT" },
        ownership: {},
        deployable: { placement: "MELEE", placementRestrictions: [], retreatRestrictions: [], refund: null },
        hooks: Hooks.empty().set(units.tick, {
            priority: 0,
            id: "tick-resource",
            invoke(current) {
                current = dp.modify(current, player(current), 2);
                if (fail) {
                    interrupted = current;
                    throw failure;
                }
                return { state: current, value: undefined };
            },
        }),
    };
    const before = battle([], {
        deployment: account,
        initialCards: [{ definition: cardDefinition, unitDefinition: operator }],
    });
    const card = cards.ref([...cards.all(before, player(before))][0]);
    const commands = [
        { direction: null, type: "DEPLOY_UNIT", ref: card, tilePosition: [1, 0] },
    ];
    const completed = step(before, commands);
    assert.equal(completed.tick, 1);
    assert.deepEqual(units.all(completed).map(({ definition, position }) => [definition.id, position]).toArray(), [
        ["operator", [1, 0]],
    ]);
    assert.equal(singleAccount(completed).dp.balance, 17);
    assert.equal(card.get(completed).supply.stock, 0);
    const finished = step(completed, []);
    assert.equal(finished.tick, 2);
    assert.equal(singleAccount(finished).dp.balance, 19);

    fail = true;
    let branch = before;
    assert.throws(() => { branch = step(branch, commands); }, (error) => error === failure);
    assert.equal(singleAccount(interrupted).dp.balance, 17);
    assert.equal(branch.tick, 0);
    assert.equal(singleAccount(branch).dp.balance, 20);
    assert.equal(card.get(branch).supply.stock, 1);
    assert.deepEqual([...units.all(branch)], []);
});

test("Runtime filters ACTIVATE commands by MANUAL rather than ordinary Skill eligibility", () => {
    const manual = {
        id: "MANUAL", sp: null,
        initialize: state => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL", startup: null, ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
        },
    };
    const content = { ...manual, id: "CONTENT", activation: { ...manual.activation, trigger: "CONTENT" } };
    let state = battle([manual, content].map(program => ({
        hooks: Hooks.empty(), initial: {}, position: [1, 1],
        definition: { id: program.id, hooks: Hooks.empty(), skill: { definition: program } },
    })));
    const sources = [0, 1].map(index => units.ref(get(state, index)));
    state = step(state, sources.map(ref => ({ type: "SKILL", ref, operation: "ACTIVATE" })));
    assert.ok(sources[0].get(state).skill.activation);
    assert.equal(sources[1].get(state).skill.activation, null);

    const explicit = skills.activate(state, skills.ref(sources[1].get(state).skill), null);
    assert.ok(explicit.value);
});
