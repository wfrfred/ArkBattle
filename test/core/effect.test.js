// Contract: [effect](../../docs/architecture/effect.md).
import { attribute as defineAttribute } from "../helpers/attribute.js";
import { Hooks } from "../../dist/core/hook.js";
import test from "node:test";
import assert from "node:assert/strict";
import { battle, get } from "../helpers/battle.js";
import { createCardDefinition } from "../helpers/deployable.js";
import * as units from "../../dist/core/unit/index.js";
import * as effects from "../../dist/core/effect/index.js";
import * as offense from "../../dist/core/unit/capability/offense/index.js";
import * as deployment from "../../dist/core/battle/deployment/index.js";
import * as cards from "../../dist/core/battle/deployment/deck/card/index.js";
import { create as modifier } from "../../dist/core/common/modifier.js";
import { update, remove } from "../../dist/core/unit/operations.js";
import { step } from "../../dist/core/battle/index.js";
import { battleEffectInitial, effectInitial } from "../helpers/effect.js";

const operator = { id: "operator", hooks: Hooks.empty(), offense: { attack: defineAttribute(100) } };

test("canEnable gates actual participation while preserving intent, time and DEFAULT competition", () => {
    const trace = [];
    let state = battle([{ hooks: Hooks.empty(), initial: {}, definition: operator, position: [1, 1] }]);
    const owner = units.ref(get(state, 0));
    const inhibition = {
        id: "inhibit",
        group: null,
        initialize: () => ({}),
        onEnable: (state, self) => effects.reconcile(state, self.ref.host),
        onDisable: (state, self) => effects.reconcile(state, self.ref.host),
    };
    const low = {
        id: "low",
        group: { id: "competing", type: "DEFAULT", priority: 0 },
        initialize: () => ({}),
    };
    const high = {
        id: "high",
        group: { id: "competing", type: "DEFAULT", priority: 1 },
        initialize: () => ({ count: 0 }),
        canEnable: (state, self) => !effects.forHost(state, self.ref.host).some(effect =>
            effect.definition === inhibition && effect.lifecycle === "ACTIVE",
        ),
        onInstall(state) { trace.push("install"); return state; },
        onEnable(state) { trace.push("enable"); return state; },
        onDisable(state) { trace.push("disable"); return state; },
        onTick: (state, self) => effects.setState(state, effects.ref(self), { count: self.state.count + 1 }),
    };
    const weak = effects.install(state, owner, low, effectInitial);
    const inhibitor = effects.install(weak.state, owner, inhibition, effectInitial);
    const strong = effects.install(inhibitor.state, owner, high, {
        ...effectInitial,
        expiration: { type: "DURATION", duration: 10, remaining: 10, rate: [] },
    });
    state = step(strong.state, []);
    assert.deepEqual(trace, ["install"]);
    assert.equal(strong.value.get(state).expiration.remaining, 9);
    assert.equal(strong.value.get(state).state.count, 0);
    assert.equal(strong.value.get(state).enabled, true);
    assert.equal(strong.value.get(state).lifecycle, "INACTIVE");
    assert.equal(weak.value.get(state).lifecycle, "INACTIVE");
    state = effects.remove(state, inhibitor.value);
    assert.equal(strong.value.get(state).lifecycle, "ACTIVE");
    state = step(state, []);
    assert.equal(strong.value.get(state).state.count, 1);
    const inhibitor2 = effects.install(state, owner, inhibition, effectInitial);
    state = effects.setEnabled(inhibitor2.state, strong.value, false);
    state = effects.remove(state, inhibitor2.value);
    assert.equal(strong.value.get(state).lifecycle, "INACTIVE");
    assert.equal(weak.value.get(state).lifecycle, "INACTIVE");
    state = effects.setEnabled(state, strong.value, true);
    assert.equal(strong.value.get(state).lifecycle, "ACTIVE");
    assert.equal(strong.value.get(state).state.count, 1);
    assert.deepEqual(trace, ["install", "enable", "disable", "enable"]);
    state = effects.remove(state, strong.value);
    assert.equal(weak.value.get(state).lifecycle, "ACTIVE");
});

test("unhosted and Card effects share the lifecycle and keep host groups independent", () => {
    const trace = [];
    const group = { id: "global-rule", type: "UNIQUE" };
    const controller = {
        id: "global-rule",
        group,
        initialize: () => ({ count: 0 }),
        onInstall(state) {
            trace.push("install");
            return state;
        },
        onEnable(state) {
            trace.push("enable");
            return state;
        },
        onDisable(state, self) {
            trace.push(["disable", self.lifecycle]);
            return effects.setState(state, effects.ref(self), { count: self.state.count + 1 });
        },
        onTick: (state, self) =>
            effects.setState(state, effects.ref(self), { count: self.state.count + 2 }),
        onEnd(state, self) {
            trace.push(["end", self.state.count]);
            return state;
        },
    };
    const initial = battle([], {
        initialEffects: [{ ...battleEffectInitial, definition: controller }],
        deployment: {
            costCeiling: 99,
            dp: { initial: 0, min: 0, max: 99, recoveryInterval: null },
            slot: { limit: 1 },
        },
        initialCards: [{
            definition: createCardDefinition(),
            unitDefinition: {
                ...operator,
                occupancy: { slot: "OCCUPANT" },
                deployable: { retreatRestrictions: [], refund: null },
            },
        }],
    });
    const controllerRef = effects.ref(effects.forHost(initial, null).find(self =>
        self.definition === controller,
    ));
    const card = cards.ref(cards.all(initial).find(() => true));
    const linked = effects.install(initial, card, {
        id: "card-dependent", group, initialize: () => ({}),
        onEnd(state) {
            trace.push("dependent");
            return state;
        },
    }, { ...effectInitial, scopes: [controllerRef] });
    let state = effects.setEnabled(linked.state, controllerRef, false);
    state = step(state, []);
    assert.equal(controllerRef.get(state).state.count, 1);
    state = effects.setEnabled(state, controllerRef, true);
    state = step(state, []);
    state = effects.remove(state, controllerRef);
    assert.equal(controllerRef.get(state), undefined);
    assert.equal(linked.value.get(state), undefined);
    assert.ok(card.get(state));
    assert.deepEqual(trace, [
        "install", "enable", ["disable", "INACTIVE"], "enable",
        ["disable", "ENDING"], "dependent", ["end", 4],
    ]);
});

test("installation, participation, and ending preserve completed business and current private state", () => {
    const observed = [];
    const definition = {
        id: "buff",
        group: null,
        initialize: () => ({ activations: 0 }),
        onInstall(state, self) {
            observed.push(["install", self.lifecycle]);
            return effects.setState(state, effects.ref(self), { activations: 1 });
        },
        onEnable(state, self) {
            observed.push(["enable", self.state.activations]);
            return update(
                state,
                self.ref.host,
                offense.setAttackContribution({
                    group: null,
                    id: "buff",
                    value: [modifier({ addition: 20 })],
                }),
            );
        },
        onDisable(state, self) {
            state = update(state, self.ref.host, offense.removeAttackContribution("buff"));
            return effects.setState(state, effects.ref(self), {
                activations: self.state.activations + 1,
            });
        },
        onEnd(state, self) {
            observed.push([
                "end",
                self.lifecycle,
                self.state.activations,
                offense.resolveAttack(state, self.ref.host.get(state)),
            ]);
            return state;
        },
    };
    let state = battle([{ hooks: Hooks.empty(), initial: {}, definition: operator, position: [1, 1] }]);
    const owner = units.ref(get(state, 0));
    const installed = effects.install(state, owner, definition, { ...effectInitial, enabled: false });
    state = installed.state;
    assert.deepEqual(observed, [["install", "INSTALLING"]]);
    state = effects.setEnabled(state, installed.value, true);
    assert.equal(offense.resolveAttack(state, owner.get(state)), 120);
    state = effects.setEnabled(state, installed.value, false);
    assert.equal(offense.resolveAttack(state, owner.get(state)), 100);
    state = effects.setEnabled(state, installed.value, true);
    state = effects.remove(state, installed.value);
    assert.equal(installed.value.get(state), undefined);
    assert.deepEqual(observed.at(-1), ["end", "ENDING", 3, 100]);

    const instant = {
        id: "instant",
        group: null,
        initialize: () => ({}),
        onInstall(state) {
            observed.push("instant");
            return state;
        },
        onEnable: () => assert.fail("expired installation must not enable"),
        onTick: () => assert.fail("expired installation must not tick"),
        onDisable: () => assert.fail("never-active installation must not disable"),
        onEnd(state) {
            observed.push("instant-ended");
            return state;
        },
    };
    const expired = effects.install(state, owner, instant, {
        ...effectInitial,
        expiration: { type: "DURATION", duration: 0, remaining: 0, rate: [] },
    });
    state = expired.state;
    assert.equal(expired.value.get(state), undefined);
    assert.deepEqual(observed.slice(-2), ["instant", "instant-ended"]);

    const ended = effects.install(state, owner, {
        ...instant,
        id: "self-ending",
        onInstall: (current, self) => effects.remove(current, effects.ref(self)),
    }, effectInitial);
    assert.equal(ended.value.get(ended.state), undefined);

    const renewed = effects.install(state, owner, {
        ...instant,
        id: "renewed-on-install",
        onInstall: (current, self) => effects.setExpiration(current, effects.ref(self), {
            type: "DURATION", duration: 2, remaining: 2, rate: [],
        }),
        onEnable(current, self) {
            observed.push(["renewed", self.expiration.remaining]);
            return current;
        },
    }, { ...effectInitial, expiration: { type: "DURATION", duration: 0, remaining: 0, rate: [] } });
    assert.equal(renewed.value.get(renewed.state).lifecycle, "ACTIVE");
    assert.deepEqual(observed.at(-1), ["renewed", 2]);
});

test("DEFAULT retains candidates and installs them before priority and enabled determine participation", () => {
    const installed = [];
    const weak = {
        id: "weak",
        group: { type: "DEFAULT", id: "overall", priority: 1 },
        initialize: () => ({ bonus: 10 }),
        onInstall(state, self) {
            installed.push(self.definition.id);
            return state;
        },
        onEnable: (state, self) =>
            update(
                state,
                self.ref.host,
                offense.setAttackContribution({
                    group: null,
                    id: "overall",
                    value: [modifier({ addition: self.state.bonus })],
                }),
            ),
        onDisable: (state, self) =>
            update(state, self.ref.host, offense.removeAttackContribution("overall")),
    };
    const strong = {
        ...weak,
        id: "strong",
        group: { ...weak.group, priority: 2 },
        initialize: () => ({ bonus: 20 }),
    };
    const later = { ...strong, id: "later", initialize: () => ({ bonus: 30 }) };
    let state = battle([{ hooks: Hooks.empty(), initial: {}, definition: operator, position: [1, 1] }]);
    const owner = units.ref(get(state, 0));
    const low = effects.install(state, owner, weak, effectInitial);
    const high = effects.install(low.state, owner, strong, effectInitial);
    const equal = effects.install(high.state, owner, later, effectInitial);
    state = equal.state;
    assert.deepEqual(installed, ["weak", "strong", "later"]);
    assert.equal(offense.resolveAttack(state, owner.get(state)), 120);
    state = effects.setEnabled(state, high.value, false);
    assert.equal(low.value.get(state).lifecycle, "INACTIVE");
    assert.equal(equal.value.get(state).lifecycle, "INACTIVE");
    assert.equal(offense.resolveAttack(state, owner.get(state)), 100);
    state = effects.remove(state, high.value);
    assert.equal(offense.resolveAttack(state, owner.get(state)), 130);
    state = effects.remove(state, equal.value);
    assert.equal(offense.resolveAttack(state, owner.get(state)), 110);
});

test("time advances independently of participation, publishes before active business, and permits renewal and manual progress", () => {
    const observed = [];
    const ended = [];
    const laterTicks = [];
    let renewed = false;
    let state = battle([{ hooks: Hooks.empty(), initial: {}, definition: operator, position: [1, 1] }]);
    const owner = units.ref(get(state, 0));
    const duration = effects.install(
        state,
        owner,
        {
            id: "duration",
            group: null,
            initialize: () => ({}),
            onTick(current, self, previous) {
                observed.push([previous.remaining, self.expiration.remaining]);
                assert.equal(effects.ref(self).get(current).expiration, self.expiration);
                if (current.tick === 2) {
                    return effects.install(current, self.ref.host, {
                        id: "added-during-tick",
                        group: null,
                        initialize: () => ({}),
                        onTick(next) {
                            laterTicks.push(next.tick);
                            return next;
                        },
                    }, { ...effectInitial, expiration: { type: "DEADLINE", tick: 3 } }).state;
                }
                if (self.expiration.remaining === 0 && !renewed) {
                    renewed = true;
                    return effects.setExpiration(current, effects.ref(self), {
                        ...self.expiration,
                        remaining: 2,
                    });
                }
                return current;
            },
            onEnd(current) {
                ended.push("duration");
                return current;
            },
        },
        {
            ...effectInitial,
            expiration: { type: "DURATION", duration: 3, remaining: 3, rate: [] },
            enabled: false,
        },
    );
    const deadline = effects.install(
        duration.state,
        owner,
        {
            id: "deadline",
            group: null,
            initialize: () => ({}),
            onTick: () => assert.fail("inactive deadline must not run business"),
            onEnd(current) {
                ended.push("deadline");
                return current;
            },
        },
        { ...effectInitial, expiration: { type: "DEADLINE", tick: 100 }, enabled: false },
    );
    const manual = effects.install(
        deadline.state,
        owner,
        {
            id: "manual",
            group: null,
            initialize: () => ({}),
            onTick(current, self, previous) {
                assert.equal(previous.remaining, self.expiration.remaining);
                return effects.setExpiration(current, effects.ref(self), {
                    ...self.expiration,
                    remaining: self.expiration.remaining - 1,
                });
            },
            onEnd(current) {
                ended.push("manual");
                return current;
            },
        },
        { ...effectInitial, expiration: { type: "DURATION", duration: 2, remaining: 2, rate: [{ id: "test/manual-rate", group: null, value: 0 }] } },
    );
    state = effects.advance({ ...manual.state, tick: 1 });
    assert.equal(duration.value.get(state).expiration.remaining, 2);
    assert.deepEqual(observed, []);
    state = effects.setExpiration(state, deadline.value, { type: "DEADLINE", tick: 1 });
    assert.notEqual(deadline.value.get(state), undefined);
    state = effects.setEnabled(state, duration.value, true);
    for (let tick = 2; tick <= 5; tick++) state = effects.advance({ ...state, tick });
    assert.deepEqual(observed, [
        [2, 1],
        [1, 0],
        [2, 1],
        [1, 0],
    ]);
    assert.deepEqual(new Set(ended), new Set(["deadline", "manual", "duration"]));
    assert.deepEqual(laterTicks, [3]);
    assert.equal(duration.value.get(state), undefined);
});

test("EXTEND and EXTEND_TIME renew the retained instance without creating incoming content", () => {
    let installations = 0;
    const extend = {
        id: "retained",
        group: { type: "EXTEND", id: "renewal" },
        initialize: () => ({ sampled: "retained" }),
        onInstall(state) {
            installations++;
            return state;
        },
    };
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: operator, position: [1, 1] },
        { hooks: Hooks.empty(), initial: {}, definition: operator, position: [0, 1] },
    ]);
    const owner = units.ref(get(state, 0));
    const source = units.ref(get(state, 1));
    const first = effects.install(state, owner, extend, {
        ...effectInitial,
        source,
        scopes: [source],
        expiration: { type: "DURATION", duration: 3, remaining: 3, rate: [] },
    });
    state = effects.advance({ ...first.state, tick: 1 });
    const renewed = effects.install(
        state,
        owner,
        {
            ...extend,
            id: "incoming",
            initialize: () => assert.fail("merged input must not initialize a temporary instance"),
            onInstall: () => assert.fail("merged input must not run installation business"),
        },
        { ...effectInitial, expiration: { type: "DURATION", duration: 7, remaining: 7, rate: [] } },
    );
    state = renewed.state;
    assert.equal(renewed.value, first.value);
    const retained = first.value.get(state);
    assert.equal(retained.definition, extend);
    assert.deepEqual(retained.state, { sampled: "retained" });
    assert.equal(retained.source, source);
    assert.deepEqual(retained.expiration, { type: "DURATION", duration: 3, remaining: 7, rate: [] });
    assert.equal(installations, 1);
    assert.throws(
        () => effects.install(state, owner, {
            ...extend,
            id: "incompatible-default",
            group: { ...extend.group, type: "DEFAULT" },
            initialize: () => assert.fail("incompatible group must be detected before installation"),
        }, effectInitial),
        { name: "TypeError", message: /renewal/ },
    );

    const cumulative = {
        id: "cumulative",
        group: { type: "EXTEND_TIME", id: "cumulative" },
        initialize: () => ({}),
    };
    const original = effects.install(state, owner, cumulative, {
        ...effectInitial,
        expiration: { type: "DURATION", duration: 3, remaining: 3, rate: [] },
    });
    state = effects.advance({ ...original.state, tick: 2 });
    const extended = effects.install(state, owner, cumulative, {
        ...effectInitial,
        expiration: { type: "DURATION", duration: 4, remaining: 4, rate: [] },
    });
    assert.equal(extended.value, original.value);
    assert.deepEqual(original.value.get(extended.state).expiration, {
        type: "DURATION",
        duration: 7,
        remaining: 6,
        rate: [],
    });
    state = effects.setExpiration(extended.state, original.value, { type: "DEADLINE", tick: 1 });
    const resumed = effects.install(state, owner, cumulative, {
        ...effectInitial,
        expiration: { type: "DURATION", duration: 4, remaining: 4, rate: [] },
    });
    assert.deepEqual(original.value.get(resumed.state).expiration, { type: "DEADLINE", tick: 6 });
    state = remove(resumed.state, source, { reason: "SCRIPT" });
    assert.equal(first.value.get(state), undefined);
    assert.notEqual(original.value.get(state), undefined);
});

test("STACK separates effective output, manual consumption, and natural decay while preserving one instance", () => {
    const changes = [];
    let installations = 0;
    const stacked = {
        id: "stacked",
        group: {
            type: "STACK",
            id: "stacked",
            maxCount: 3,
            maxEffectiveCount: 2,
            refreshAtMax: true,
            expirationPolicy: "DECAY",
        },
        initialize: () => ({}),
        onInstall(state) {
            installations++;
            return state;
        },
        onEnable: (state, self) =>
            update(
                state,
                self.ref.host,
                offense.setAttackContribution({
                    group: null,
                    id: "stacked",
                    value: [modifier({ addition: 10 * effects.stacks(self) })],
                }),
            ),
        onStackChange(state, self, previous) {
            assert.equal(effects.ref(self).get(state).stackCount, self.stackCount);
            changes.push([previous, self.stackCount, self.expiration.remaining]);
            if (self.lifecycle !== "ACTIVE") {
                return state;
            }
            return update(
                state,
                self.ref.host,
                offense.setAttackContribution({
                    group: null,
                    id: "stacked",
                    value: [modifier({ addition: 10 * effects.stacks(self) })],
                }),
            );
        },
        onDisable: (state, self) =>
            update(state, self.ref.host, offense.removeAttackContribution("stacked")),
    };
    let state = battle([{ hooks: Hooks.empty(), initial: {}, definition: operator, position: [1, 1] }]);
    const owner = units.ref(get(state, 0));
    assert.throws(() => effects.install(state, owner, stacked, {
        ...effectInitial,
        expiration: { type: "DEADLINE", tick: 10 },
    }), TypeError);
    const first = effects.install(state, owner, stacked, {
        ...effectInitial,
        expiration: { type: "DURATION", duration: 2, remaining: 2, rate: [] },
    });
    assert.throws(() => effects.setExpiration(first.state, first.value, {
        type: "DEADLINE", tick: 10,
    }), TypeError);
    state = effects.advance({ ...first.state, tick: 1 });
    const incoming = {
        ...stacked,
        id: "incoming-stack",
        group: { ...stacked.group, maxCount: 1, maxEffectiveCount: 1, refreshAtMax: false },
    };
    const second = effects.install(state, owner, incoming, {
        ...effectInitial,
        expiration: { type: "DURATION", duration: 5, remaining: 5, rate: [] },
    });
    const third = effects.install(second.state, owner, stacked, {
        ...effectInitial,
        expiration: { type: "DURATION", duration: 2, remaining: 2, rate: [] },
    });
    state = effects.advance({ ...third.state, tick: 2 });
    const full = effects.install(state, owner, incoming, {
        ...effectInitial,
        expiration: { type: "DURATION", duration: 6, remaining: 6, rate: [] },
    });
    state = full.state;
    assert.equal(second.value, first.value);
    assert.equal(third.value, first.value);
    assert.equal(full.value, first.value);
    assert.equal(installations, 1);
    assert.equal(first.value.get(state).stackCount, 3);
    assert.equal(offense.resolveAttack(state, owner.get(state)), 120);
    assert.deepEqual(changes, [
        [1, 2, 5],
        [2, 3, 5],
    ]);
    state = effects.setEnabled(state, first.value, false);
    assert.equal(offense.resolveAttack(state, owner.get(state)), 100);
    state = effects.decreaseStack(state, first.value, 1);
    assert.equal(first.value.get(state).expiration.remaining, 6);
    assert.equal(offense.resolveAttack(state, owner.get(state)), 100);
    for (let tick = 3; tick <= 8; tick++) state = effects.advance({ ...state, tick });
    assert.equal(first.value.get(state).stackCount, 1);
    assert.equal(first.value.get(state).expiration.remaining, 2);
    assert.equal(offense.resolveAttack(state, owner.get(state)), 100);
    state = effects.setEnabled(state, first.value, true);
    assert.equal(offense.resolveAttack(state, owner.get(state)), 110);
    for (let tick = 9; tick <= 10; tick++) state = effects.advance({ ...state, tick });
    assert.equal(first.value.get(state), undefined);
    assert.equal(offense.resolveAttack(state, owner.get(state)), 100);
    assert.deepEqual(changes, [
        [1, 2, 5],
        [2, 3, 5],
        [3, 2, 6],
        [2, 1, 2],
    ]);

    const endTogether = {
        id: "end-together",
        initialize: () => ({}),
        group: {
            ...stacked.group,
            id: "end-together",
            expirationPolicy: "END",
            maxCount: 2,
            refreshAtMax: false,
        },
    };
    const endFirst = effects.install(state, owner, endTogether, {
        ...effectInitial,
        expiration: { type: "DEADLINE", tick: 11 },
    });
    assert.throws(
        () => effects.install(endFirst.state, owner, {
            ...endTogether,
            id: "incompatible-decay",
            group: { ...endTogether.group, expirationPolicy: "DECAY" },
        }, effectInitial),
        { name: "TypeError", message: /end-together/ },
    );
    const endSecond = effects.install(endFirst.state, owner, endTogether, {
        ...effectInitial,
        expiration: { type: "DURATION", duration: 1, remaining: 1, rate: [] },
    });
    const capped = effects.install(endSecond.state, owner, endTogether, {
        ...effectInitial,
        expiration: { type: "DURATION", duration: 10, remaining: 10, rate: [] },
    });
    state = effects.advance({ ...capped.state, tick: 11 });
    assert.equal(endFirst.value.get(state), undefined);
    const consumed = effects.install(state, owner, endTogether, effectInitial);
    state = effects.decreaseStack(consumed.state, consumed.value, 1);
    assert.equal(consumed.value.get(state), undefined);
});

test("UNIQUE groups distinguish shared, Unit, and absent sources while source attribution remains independent of scope", () => {
    const definition = {
        id: "independent",
        group: {
            type: "UNIQUE", id: "independent",
            partition: (battle, source) => source?.get(battle) === undefined ? null : source,
        },
        initialize: () => ({}),
    };
    const bySource = {
        ...definition,
        group: { ...definition.group, partition: (_battle, source) => source },
    };
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: operator, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: operator, position: [0, 1] },
        { hooks: Hooks.empty(), initial: {}, definition: operator, position: [1, 1] },
    ]);
    const a = units.ref(get(state, 0));
    const b = units.ref(get(state, 1));
    const owner = units.ref(get(state, 2));
    const first = effects.install(state, owner, definition, { ...effectInitial, source: a, enabled: false });
    const rejected = effects.install(
        first.state,
        owner,
        {
            ...bySource,
            initialize: () => assert.fail("rejected input must not initialize"),
            onInstall: () => assert.fail("rejected input must not install"),
        },
        { ...effectInitial, source: a },
    );
    assert.equal(rejected.value, null);
    const other = effects.install(rejected.state, owner, definition, { ...effectInitial, source: b });
    const absent = effects.install(other.state, owner, definition, effectInitial);
    assert.notEqual(other.value, null);
    assert.notEqual(absent.value, null);
    const shared = {
        ...definition,
        group: { type: "UNIQUE", id: "independent" },
    };
    const unpartitioned = effects.install(absent.state, owner, shared, { ...effectInitial, source: a });
    assert.notEqual(unpartitioned.value, null);
    assert.equal(unpartitioned.value.get(unpartitioned.state).lifecycle, "ACTIVE");
    assert.equal(absent.value.get(unpartitioned.state).lifecycle, "ACTIVE");
    assert.equal(effects.install(unpartitioned.state, owner, shared, { ...effectInitial, source: b }).value, null);
    const bound = effects.install(
        unpartitioned.state,
        owner,
        {
            id: "bound",
            group: null,
            initialize: () => ({}),
        },
        { ...effectInitial, source: a, scopes: [a] },
    );
    state = remove(bound.state, a, { reason: "SCRIPT" });
    assert.equal(bound.value.get(state), undefined);
    assert.equal(first.value.get(state).source, a);
    assert.equal(effects.install(state, owner, bySource, { ...effectInitial, source: a }).value, null);
    state = remove(state, owner, { reason: "SCRIPT" });
    assert.equal(first.value.get(state), undefined);
    assert.equal(other.value.get(state), undefined);
});

test("source grouping follows persistent Cards across redeployment and keeps Card and Unit identities separate", () => {
    const deployable = {
        ...operator,
        occupancy: { slot: "OCCUPANT" },
        deployable: { retreatRestrictions: [], refund: null },
    };
    const card = { definition: createCardDefinition(), unitDefinition: deployable };
    let state = battle([{ hooks: Hooks.empty(), initial: {}, definition: operator, position: [1, 1] }], {
        deployment: {
            costCeiling: 99,
            dp: { initial: 0, min: 0, max: 99, recoveryInterval: null },
            slot: { limit: 2 },
        },
        initialCards: [card, card],
    });
    const owner = units.ref(get(state, 0));
    const [a, b] = [...cards.all(state)].map(cards.ref);
    const definition = {
        id: "card-source",
        initialize: () => ({}),
        group: {
            type: "UNIQUE", id: "card-source",
            partition: (battle, source) => source === null ? null : (deployment.cardForUnit(battle, source) ?? source),
        },
    };
    const firstUnit = cards.deploy(state, { card: a, tilePosition: [0, 0], direction: null, quote: null, restrictions: [] });
    const firstSource = firstUnit.value;
    const installed = effects.install(firstUnit.state, owner, definition, { ...effectInitial, source: firstSource });
    state = deployment.retreat(installed.state, firstSource);
    assert.equal(firstSource.get(state), undefined);
    assert.equal(effects.install(state, owner, definition, { ...effectInitial, source: firstSource }).value, null);
    state = effects.remove(state, installed.value);
    const delayed = {
        ...definition,
        id: "delayed-card-source",
        group: { ...definition.group, id: "delayed-card-source" },
    };
    const lateInstall = effects.install(state, owner, delayed, { ...effectInitial, source: firstSource });
    state = lateInstall.state;
    assert.notEqual(lateInstall.value, null);
    const redeployed = cards.deploy(state, { card: a, tilePosition: [0, 0], direction: null, quote: null, restrictions: [] });
    state = redeployed.state;
    assert.notEqual(redeployed.value, null);
    const nextSource = redeployed.value;
    assert.notEqual(nextSource, firstSource);
    assert.equal(effects.install(state, owner, delayed, { ...effectInitial, source: nextSource }).value, null);
    const otherUnit = cards.deploy(state, { card: b, tilePosition: [1, 0], direction: null, quote: null, restrictions: [] });
    const other = effects.install(otherUnit.state, owner, delayed, {
        ...effectInitial,
        source: otherUnit.value,
    });
    assert.notEqual(other.value, null);
    const unitSource = effects.install(other.state, owner, delayed, { ...effectInitial, source: owner });
    assert.notEqual(unitSource.value, null);
    assert.equal(lateInstall.value.get(unitSource.state).source, firstSource);
});

test("host queries preserve interleaved registration order and captured battle versions", () => {
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: operator, position: [1, 1] },
        { hooks: Hooks.empty(), initial: {}, definition: operator, position: [2, 1] },
    ]);
    const first = units.ref(get(state, 0));
    const second = units.ref(get(state, 1));
    const definition = { id: "indexed", group: null, initialize: () => ({ value: 0 }) };
    const references = [];
    for (const host of [first, null, second, first, null]) {
        const installed = effects.install(state, host, definition, effectInitial);
        state = installed.state;
        references.push(installed.value);
    }
    const initial = state;
    const [a1, global1, b1, a2, global2] = references;
    const captured = effects.forHost(initial, first);
    const ids = query => query.map(effect => effect.id).toArray();
    assert.deepEqual(ids(effects.all(initial)), [0, 1, 2, 3, 4]);
    assert.deepEqual(ids(captured), [0, 3]);
    assert.deepEqual(ids(effects.forHost(initial, second)), [2]);
    assert.deepEqual(ids(effects.forHost(initial, null)), [1, 4]);
    const other = units.ref(get(battle([
        { hooks: Hooks.empty(), initial: {}, definition: operator, position: [1, 1] },
    ]), 0));
    assert.equal(other.id, first.id);
    assert.notEqual(other, first);
    assert.deepEqual(ids(effects.forHost(initial, other)), []);

    state = effects.setState(state, a1, { value: 1 });
    state = effects.setEnabled(state, a2, false);
    // Membership is independent of participation, and replacing an effect
    // does not change its registration position.
    assert.deepEqual(ids(effects.forHost(state, first)), [0, 3]);
    assert.equal(effects.forHost(state, first).find(effect => effect.ref === a1), a1.get(state));
    assert.equal(effects.forHost(state, first).find(effect => effect.ref === a2).lifecycle, "INACTIVE");

    state = effects.remove(state, b1);
    assert.deepEqual(ids(effects.forHost(state, second)), []);
    const b2 = effects.install(state, second, definition, effectInitial);
    state = effects.remove(b2.state, a2);
    const a3 = effects.install(state, first, definition, effectInitial);
    state = a3.state;
    assert.deepEqual(ids(effects.all(state)), [0, 1, 4, 5, 6]);
    assert.deepEqual(ids(effects.forHost(state, first)), [0, 6]);
    assert.deepEqual(ids(effects.forHost(state, second)), [5]);
    assert.deepEqual(ids(effects.forHost(state, null)), [1, 4]);
    assert.equal(global1.get(state), global1.get(initial));
    assert.equal(global2.get(state), global2.get(initial));

    // Materializing the same lazy query again must still read the earlier
    // instance objects, including the subsequently removed effect.
    assert.deepEqual(captured.map(effect => [effect.id, effect.state.value, effect.lifecycle]).toArray(), [
        [0, 0, "ACTIVE"], [3, 0, "ACTIVE"],
    ]);
    assert.ok(b1.get(initial));
    assert.deepEqual(ids(effects.forHost(initial, second)), [2]);
});

test("host membership includes installing and ending effects until final removal", () => {
    const initial = battle([{ hooks: Hooks.empty(), initial: {}, definition: operator, position: [1, 1] }]);
    const owner = units.ref(get(initial, 0));
    const plain = { id: "plain", group: null, initialize: () => ({}) };
    const stable = effects.install(initial, owner, plain, effectInitial);
    const members = (state, host) => effects.forHost(state, host).map(effect => [effect.id, effect.lifecycle]).toArray();
    let replacement;
    const ending = effects.install(stable.state, owner, {
        ...plain,
        id: "replacing",
        onInstall(state, self) {
            assert.deepEqual(members(state, owner), [[0, "ACTIVE"], [1, "INSTALLING"]]);
            assert.equal(effects.forHost(state, owner).find(effect => effect.ref === self.ref), self);
            return state;
        },
        onEnd(state, self) {
            assert.deepEqual(members(state, owner), [[0, "ACTIVE"], [1, "ENDING"]]);
            assert.equal(effects.forHost(state, owner).find(effect => effect.ref === self.ref), self);
            assert.deepEqual(members(state, self.ref), []);
            replacement = effects.install(state, owner, plain, effectInitial);
            assert.deepEqual(members(replacement.state, owner), [[0, "ACTIVE"], [1, "ENDING"], [3, "ACTIVE"]]);
            return replacement.state;
        },
    }, effectInitial);
    const dependent = effects.install(ending.state, ending.value, {
        ...plain,
        id: "nested",
        onEnd(state, self) {
            assert.deepEqual(members(state, ending.value), [[2, "ENDING"]]);
            assert.equal(self.ref.get(state), self);
            assert.equal(ending.value.get(state).lifecycle, "ENDING");
            return state;
        },
    }, effectInitial);
    const captured = effects.forHost(dependent.state, ending.value);
    assert.deepEqual(members(dependent.state, ending.value), [[2, "ACTIVE"]]);

    const state = effects.remove(dependent.state, ending.value);
    assert.deepEqual(members(state, owner), [[0, "ACTIVE"], [3, "ACTIVE"]]);
    assert.equal(effects.forHost(state, owner).find(effect => effect.ref === replacement.value), replacement.value.get(state));
    assert.deepEqual(members(state, ending.value), []);
    assert.equal(ending.value.get(state), undefined);
    assert.equal(dependent.value.get(state), undefined);
    assert.equal(captured.find(() => true), dependent.value.get(dependent.state));
});

test("duration constructs an ordinary duration without rounding or sharing rate storage", () => {
    const zero = effects.duration(0);
    const fractional = effects.duration(2.5);
    assert.deepEqual(zero, { type: "DURATION", duration: 0, remaining: 0, rate: [] });
    assert.deepEqual(fractional, { type: "DURATION", duration: 2.5, remaining: 2.5, rate: [] });
    assert.notEqual(zero.rate, fractional.rate);
});
