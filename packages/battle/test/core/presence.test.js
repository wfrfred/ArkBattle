// Contract: [presence](../../../../docs/architecture/presence.md).
import { attribute as defineAttribute } from "../helpers/attribute.js";
import test from "node:test";
import assert from "node:assert/strict";
import { Hooks } from "../../dist/core/hook.js";
import { battle, get, account, player } from "../helpers/battle.js";
import * as units from "../../dist/core/unit/index.js";
import { createChange } from "../../dist/core/unit/change.js";
import * as lifecycle from "../../dist/core/unit/hook.js";
import { update } from "../../dist/core/unit/operations.js";
import * as presence from "../../dist/core/unit/capability/presence/index.js";
import * as blocking from "../../dist/core/battle/blocking/index.js";
import { blocker } from "../../dist/core/unit/capability/blocking/index.js";
import * as actions from "../../dist/core/unit/capability/action/index.js";
import * as effects from "../../dist/core/effect/index.js";
import * as cards from "../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../dist/core/battle/deployment/deck/card/operations.js";
import { step } from "../../dist/core/battle/index.js";
import { effectInitial } from "../helpers/effect.js";

test("disappearance preserves deployment and lifetimes, releases blocking before cancelling actions, and removes only its restrictions", () => {
    const departures = [];
    const ended = [];
    let entries = 0;
    const program = {
        id: "attack", normalAttack: false, applyWay: "NONE", period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({ state, value: {} }),
        onTick: state => state,
        onEnd(state, _source, _self, _action, end) {
            ended.push(end);
            return state;
        },
    };
    const idle = { ...program, id: "idle" };
    const operator = {
        id: "operator", presence: {},
        hooks: Hooks.empty().set(lifecycle.entered, {
            id: "enter", priority: 0, invoke(state) { entries++; return { state, value: undefined }; },
        }).set(lifecycle.removed, {
            id: "leave", priority: 0, invoke(state, departure) { departures.push(departure); return { state, value: undefined }; },
        }),
        occupancy: { slot: "OCCUPANT" },
        ownership: {},
        deployable: { placement: "MELEE", placementRestrictions: [], retreatRestrictions: [], refund: { rate: 0.5, limit: "BASE_COST" } },
        blocker: { calculateOffset: blocking.calculateOffset, capacity: 2, rule: blocker.ground, restrictions: [] },
        action: { speed: defineAttribute(100, 20), interval: defineAttribute(10), engagementAttack: null, definitions: [program, idle] },
    };

    const cardDefinition = {
        policy: "UNIQUE",
        dp: {
            parameters: cards.dp.create({ cost: 10, step: 0.5, maxMultiplier: 2 }), increase: true,
        },
        slot: 1,
        supply: {
            consumption: 1, stock: 1, stockLimit: 1, activeLimit: 1, cooldown: 10,
        },
        deployment: cards.standardDeployment, deploymentRestrictions: [],
        selectionRestrictions: [], hooks: Hooks.empty(),
        initialize: (state) => ({ state, value: {} }),
    };
    const enemy = {
        id: "enemy", hooks: Hooks.empty(), presence: {},
        blockable: { volume: 1, restrictions: [] }, layer: { type: "GROUND" },
    };
    let state = battle([
        { definition: { id: "support", hooks: Hooks.empty(), occupancy: { slot: "SUPPORT" } }, hooks: Hooks.empty(), position: [2, 1], initial: { occupancy: { tile: [2, 1], direction: null } } },
        { definition: enemy, hooks: Hooks.empty(), initial: {}, position: [2.1, 1] },
        { definition: enemy, hooks: Hooks.empty(), initial: {}, position: [2.2, 1] },
    ], {
        deployment: {
            costCeiling: 99,
            dp: { initial: 20, min: 0, max: 99, recoveryInterval: null },
            slot: { limit: 1 },
        },
        initialCards: [{ definition: cardDefinition, unitDefinition: operator }],
    });
    const card = cards.ref([...cards.all(state, player(state))][0]);
    const deployed = deployUnit(state, { card, tilePosition: [2, 1], direction: null, quote: null });
    assert.notEqual(deployed.value, null);
    state = deployed.state;
    const owner = deployed.value;
    const targets = [1, 2].map((id) => units.ref(get(state, id)));
    const pair = owner.get(state).occupancy.pair;
    assert.ok(pair);
    const actionRef = actions.ref(owner.get(state).action.actions.get(program));
    const idleAction = actions.ref(owner.get(state).action.actions.get(idle));
    const started = actions.start(state, actionRef);
    state = started.state;
    const installed = effects.install(state, owner, {
        id: "ordinary-duration", group: null, initialize: () => ({}),
    }, { ...effectInitial, expiration: effects.duration(3) });
    state = installed.state;
    for (const target of targets) state = blocking.acquire(state, owner, target);
    let notifications = 0;
    const vanished = [];
    state = update(state, owner, units.setHook(presence.disappeared, {
        id: "observe-disappearance", priority: 0,
        invoke(current, host) {
            vanished.push(host);
            assert.equal(presence.isPresent(host.get(current)), false);
            assert.equal(actions.start(current, idleAction).value, null);
            return { state: current, value: undefined };
        },
    }));
    state = update(state, owner, units.compose(units.setHook(blocker.released, {
        id: "observe-published-restrictions", priority: 0,
        invoke(current) {
            notifications++;
            assert.deepEqual(vanished, [owner]);
            assert.equal(owner.get(current).presence.present, false);
            assert.deepEqual(blocking.blocked(current, owner), []);
            assert.ok(targets.every((target) => blocking.blockerOf(current, target) === undefined));
            assert.equal(started.value.get(current).lifecycle, "ACTIVE");
            assert.equal(actions.start(current, idleAction).value, null);
            current = blocking.acquire(current, owner, targets[0]);
            assert.deepEqual(blocking.blocked(current, owner), []);
            return { state: current, value: undefined };
        },
    }), presence.disappear()));
    assert.deepEqual(vanished, [owner]);
    state = update(state, owner, presence.disappear());
    assert.equal(notifications, 2);
    assert.equal(owner.get(state).lifecycle, "ACTIVE");
    assert.deepEqual(owner.get(state).position, [2, 1]);
    assert.equal(owner.get(state).occupancy.pair, pair);
    assert.equal(get(state, 0).occupancy.pair, pair);
    assert.equal(account(state).slot.used, 1);
    assert.equal(entries, 1);
    assert.deepEqual(departures, []);
    assert.equal(started.value.get(state), undefined);
    assert.deepEqual(ended, [{ type: "CANCELLED", reason: "SOURCE_ABSENT" }]);
    assert.ok(installed.value.get(state));

    state = step(state, []);
    state = update(state, owner, actions.setRestriction({ id: "other-source", group: null, value: { allows: () => false } }));
    state = update(state, owner, presence.appear([2, 1]));
    assert.equal(actions.start(state, actionRef).value, null);
    state = update(state, owner, actions.removeRestriction("other-source"));
    const restarted = actions.start(state, actionRef);
    assert.notEqual(restarted.value, null);
    assert.equal(restarted.value.get(restarted.state).lifecycle, "ACTIVE");
    state = update(restarted.state, owner, presence.appear([1, 1]));
    units.remove(state, owner, { reason: "RETREAT" });
    assert.deepEqual(vanished, [owner]);
});

test("composed updates publish only the final presence transition or explicit relocation", () => {
    const vanished = [];
    const hooks = Hooks.empty().set(presence.disappeared, {
        id: "record", priority: 0,
        invoke(state, host) {
            vanished.push(host.get(state).position);
            return { state, value: undefined };
        },
    });
    let state = battle([{
        definition: { id: "host", hooks, presence: {} }, hooks: Hooks.empty(), initial: {}, position: [1, 1],
    }]);
    const host = get(state, 0).ref;
    const start = state.events.length;
    const refresh = createChange(self => ({ ...self, presence: { ...self.presence } }));
    state = update(state, host, units.compose(refresh, units.setPosition([1.5, 1])));
    state = update(state, host, units.compose(
        presence.disappear(),
        units.compose(presence.appear([1, 1]), presence.appear([2, 1])),
    ));
    state = update(state, host, units.compose(presence.disappear(), presence.appear([3, 1]), presence.disappear()));
    state = update(state, host, units.compose(presence.appear([4, 1]), presence.disappear()));
    assert.deepEqual(vanished, [[3, 1]]);
    assert.deepEqual(state.events.slice(start), [
        { type: "UNIT_RELOCATED", unit: host, from: [1.5, 1], to: [2, 1], tick: state.tick },
        { type: "UNIT_DISAPPEARED", unit: host, position: [3, 1], tick: state.tick },
    ]);
});
