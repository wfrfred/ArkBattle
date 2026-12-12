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

test("unhosted and Card effects keep host groups independent and end dependents first", () => {
    const trace = [];
    const group = { id: "global-rule", type: "UNIQUE" };
    const controller = {
        id: "global-rule",
        group,
        initialize: () => ({ count: 0 }),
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
                deployable: { placement: "MELEE", retreatRestrictions: [], refund: null },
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
    assert.equal(linked.value.get(linked.state).lifecycle, "ACTIVE");
    let state = effects.setEnabled(linked.state, controllerRef, false);
    state = step(state, []);
    assert.equal(controllerRef.get(state).state.count, 0);
    state = effects.setEnabled(state, controllerRef, true);
    state = step(state, []);
    state = effects.remove(state, controllerRef);
    assert.equal(controllerRef.get(state), undefined);
    assert.equal(linked.value.get(state), undefined);
    assert.ok(card.get(state));
    assert.deepEqual(trace, ["dependent", ["end", 2]]);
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
        expiration: effects.duration(0),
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
    const rule = id => ({ id, group: null, value: { allows: (_, { self }) => self.definition !== strong } });
    state = effects.setEnableRestriction(state, owner, rule("one"));
    state = effects.setEnableRestriction(state, owner, rule("two"));
    assert.equal(high.value.get(state).enabled, true);
    assert.equal(offense.resolveAttack(state, owner.get(state)), 100);
    state = effects.removeEnableRestriction(state, owner, "one");
    assert.equal(offense.resolveAttack(state, owner.get(state)), 100);
    state = effects.removeEnableRestriction(state, owner, "two");
    assert.equal(offense.resolveAttack(state, owner.get(state)), 120);
    state = effects.remove(state, high.value);
    assert.equal(offense.resolveAttack(state, owner.get(state)), 130);
    state = effects.remove(state, equal.value);
    assert.equal(offense.resolveAttack(state, owner.get(state)), 110);
});

const candidate = {
    id: "candidate",
    group: { type: "DEFAULT", id: "competition", priority: 2 },
    initialize: () => ({ count: 0 }),
};

function tracedCandidate(trace) {
    const record = event => (state, self) => {
        trace.push([event, self.id]);
        return state;
    };
    return {
        ...candidate,
        onInstall: record("install"),
        onEnable: record("enable"),
        onDisable: record("disable"),
        onEnd: record("end"),
    };
}

test("DEFAULT priority changes preserve candidates and resolve ties by original registration", () => {
    const trace = [];
    const definition = tracedCandidate(trace);
    const first = effects.install(battle([]), null, definition, effectInitial);
    const next = effects.install(first.state, null, definition, {
        ...effectInitial,
        expiration: { type: "DURATION", duration: 10, remaining: 7, rate: [] },
    });
    let state = effects.setState(next.state, next.value, { count: 4 });
    const firstId = first.value.get(state).id;
    const later = next.value.get(state);
    assert.equal(later.groupPriority, 2);
    assert.equal(later.lifecycle, "INACTIVE");
    trace.length = 0;
    assert.equal(effects.setGroupPriority(state, next.value, 2), state);
    assert.deepEqual(trace, []);

    state = effects.setGroupPriority(state, next.value, 3);
    const promoted = next.value.get(state);
    assert.equal(promoted.lifecycle, "ACTIVE");
    assert.equal(first.value.get(state).lifecycle, "INACTIVE");
    assert.equal(promoted.groupPriority, 3);
    assert.equal(promoted.ref, next.value);
    assert.equal(promoted.id, later.id);
    assert.equal(promoted.definition, definition);
    assert.equal(definition.group.priority, 2);
    assert.equal(promoted.state, later.state);
    assert.equal(promoted.expiration, later.expiration);
    assert.deepEqual(trace, [["disable", firstId], ["enable", later.id]]);

    trace.length = 0;
    assert.equal(effects.setGroupPriority(state, next.value, 3), state);
    assert.deepEqual(trace, []);
    state = effects.setGroupPriority(state, next.value, 2);
    assert.equal(first.value.get(state).lifecycle, "ACTIVE");
    const demoted = next.value.get(state);
    assert.equal(demoted.lifecycle, "INACTIVE");
    assert.equal(demoted.id, later.id);
    assert.equal(demoted.state, later.state);
    assert.equal(demoted.expiration, later.expiration);
    assert.deepEqual(trace, [["disable", later.id], ["enable", firstId]]);
});

test("only DEFAULT effects accept priority updates and priorities must be finite", () => {
    const initial = battle([]);
    const current = effects.install(initial, null, candidate, effectInitial);
    for (const priority of [NaN, Infinity, -Infinity]) {
        const invalid = { ...candidate, group: { ...candidate.group, priority } };
        assert.throws(() => effects.install(initial, null, invalid, effectInitial), RangeError);
        assert.throws(() => effects.setGroupPriority(current.state, current.value, priority), RangeError);
    }
    for (const group of [null, { type: "UNIQUE", id: "unique" }]) {
        const other = effects.install(initial, null, { ...candidate, group }, effectInitial);
        assert.throws(() => effects.setGroupPriority(other.state, other.value, 1), TypeError);
    }
});

test("priority changes skip eligibility checks on other hosts, groups and partitions", () => {
    const initial = battle([{ hooks: Hooks.empty(), initial: {}, definition: operator, position: [1, 1] }]);
    const owner = units.ref(get(initial, 0));
    const group = { ...candidate.group, partition: (_, source) => source };
    const current = effects.install(initial, owner, { ...candidate, group }, effectInitial);
    const checked = [];
    const probe = {
        ...candidate,
        group,
        canEnable(_, self) { checked.push(self.id); return true; },
    };
    const host = effects.install(current.state, null, probe, effectInitial);
    const partition = effects.install(host.state, owner, probe, { ...effectInitial, source: owner });
    const other = effects.install(partition.state, owner, {
        ...probe, group: { ...group, id: "other" },
    }, effectInitial);
    assert.deepEqual(checked, [host, partition, other].map(entry => entry.value.get(other.state).id));
    checked.length = 0;
    const updated = effects.setGroupPriority(other.state, current.value, 3);
    assert.equal(current.value.get(updated).groupPriority, 3);
    assert.deepEqual(checked, []);
});

test("removeMatching ends weaker candidates newest first before the promoted winner without fallback", () => {
    const trace = [];
    const definition = tracedCandidate(trace);
    const first = effects.install(battle([]), null, definition, effectInitial);
    const middle = effects.install(first.state, null, definition, effectInitial);
    const last = effects.install(middle.state, null, definition, effectInitial);
    const state = effects.setGroupPriority(last.state, middle.value, 3);
    const [oldest, winner, newest] = [first, middle, last].map(entry => entry.value.get(state).id);
    trace.length = 0;
    effects.removeMatching(state, null, () => true, "PURIFIED");
    assert.deepEqual(trace, [
        ["end", newest], ["end", oldest],
        ["disable", winner], ["end", winner],
    ]);
});

test("clear retains individual durable effects and explicitly selected identities", () => {
    const enabled = [];
    const ended = [];
    const shared = {
        id: "shared",
        group: { type: "DEFAULT", id: "shared", priority: 1 },
        initialize: () => ({}),
        onEnable(state, self) {
            enabled.push(self.ref);
            return state;
        },
        onEnd(state, self, reason) {
            ended.push([self.ref, reason]);
            return state;
        },
    };
    const stronger = {
        ...shared,
        group: { ...shared.group, priority: 2 },
    };
    let state = battle([{ hooks: Hooks.empty(), initial: {}, definition: operator, position: [1, 1] }]);
    const owner = units.ref(get(state, 0));
    const ordinary = effects.install(state, owner, shared, effectInitial);
    const durable = effects.install(ordinary.state, owner, shared, { ...effectInitial, durable: true });
    const winner = effects.install(durable.state, owner, stronger, effectInitial);
    const retained = effects.install(winner.state, owner, shared, effectInitial);
    const dependent = effects.install(
        retained.state,
        owner,
        { id: "dependent", group: null, initialize: () => ({}) },
        { ...effectInitial, durable: true, scopes: [winner.value] },
    );
    enabled.length = 0;

    state = effects.clear(dependent.state, owner, effect => effect.ref === retained.value);

    assert.deepEqual([...effects.forHost(state, owner)].map(effects.ref), [durable.value, retained.value]);
    assert.deepEqual(enabled, [durable.value]);
    assert.deepEqual(ended, [[ordinary.value, "CLEARED"], [winner.value, "CLEARED"]]);
    assert.equal(dependent.value.get(state), undefined);
    assert.equal(durable.value.get(state).durable, true);
    assert.equal(retained.value.get(state).durable, false);

    state = effects.clear(state, owner);
    assert.deepEqual([...effects.forHost(state, owner)].map(effects.ref), [durable.value]);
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
        effects.composeEffect({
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
        }, [{
            id: "part", group: null, initialize: () => ({}),
            onTick(current) {
                observed.push(["part", current.tick]);
                return current;
            },
        }]),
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
        [2, 1], ["part", 2],
        [1, 0], ["part", 3],
        [2, 1], ["part", 4],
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
            group: { ...extend.group, type: "DEFAULT", priority: 0 },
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
    const refs = query => query.map(effects.ref).toArray();
    assert.deepEqual(refs(effects.all(initial)), references);
    assert.deepEqual(refs(captured), [a1, a2]);
    assert.deepEqual(refs(effects.forHost(initial, null)), [global1, global2]);
    const other = units.ref(get(battle([
        { hooks: Hooks.empty(), initial: {}, definition: operator, position: [1, 1] },
    ]), 0));
    assert.deepEqual(refs(effects.forHost(initial, other)), []);

    state = effects.setState(state, a1, { value: 1 });
    state = effects.setEnabled(state, a2, false);
    const current = effects.forHost(state, first);
    assert.deepEqual(refs(current), [a1, a2]);
    assert.equal(current.find(effect => effect.ref === a1), a1.get(state));

    state = effects.remove(state, b1);
    assert.deepEqual(refs(effects.forHost(state, second)), []);
    const b2 = effects.install(state, second, definition, effectInitial);
    state = effects.remove(b2.state, a2);
    const a3 = effects.install(state, first, definition, effectInitial);
    state = a3.state;
    assert.deepEqual(refs(effects.all(state)), [a1, global1, global2, b2.value, a3.value]);
    assert.deepEqual(refs(effects.forHost(state, first)), [a1, a3.value]);
    assert.deepEqual(effects.forHost(state, null).toArray(), [global1.get(initial), global2.get(initial)]);
    assert.deepEqual(refs(captured), [a1, a2]);
    assert.equal(captured.find(effect => effect.ref === a1), a1.get(initial));
    assert.equal(captured.find(effect => effect.ref === a2), a2.get(initial));
});

test("host membership includes installing and ending effects until final removal, including rule cleanup", () => {
    const initial = battle([{ hooks: Hooks.empty(), initial: {}, definition: operator, position: [1, 1] }]);
    const owner = units.ref(get(initial, 0));
    const plain = { id: "plain", group: null, initialize: () => ({}) };
    const denied = { ...plain, id: "denied" };
    const rule = { id: "owned", group: null, value: { allows: (_, context) => context.definition !== denied } };
    const stable = effects.install(initial, owner, {
        ...plain,
        onEnable: (state, self) => effects.setAdmissionRestriction(state, self.ref.host, rule),
        onDisable: (state, self) => effects.removeAdmissionRestriction(state, self.ref.host, rule.id),
    }, effectInitial);
    const context = { host: owner, source: null, definition: denied, resistable: false };
    assert.equal(effects.allowsAdmission(stable.state, context), false);
    const members = (state, host) => effects.forHost(state, host).toArray();
    let replacement;
    const ending = effects.install(stable.state, owner, {
        ...plain,
        id: "replacing",
        onInstall(state, self) {
            assert.deepEqual(members(state, owner), [stable.value.get(state), self]);
            assert.equal(self.lifecycle, "INSTALLING");
            return state;
        },
        onEnd(state, self) {
            assert.deepEqual(members(state, owner), [stable.value.get(state), self]);
            assert.equal(self.lifecycle, "ENDING");
            assert.deepEqual(members(state, self.ref), []);
            replacement = effects.install(state, owner, plain, effectInitial);
            assert.deepEqual(members(replacement.state, owner), [stable.value.get(state), self, replacement.value.get(replacement.state)]);
            return replacement.state;
        },
    }, effectInitial);
    const dependent = effects.install(ending.state, ending.value, {
        ...plain,
        id: "nested",
        onEnd(state, self) {
            assert.deepEqual(members(state, ending.value), [self]);
            assert.equal(self.lifecycle, "ENDING");
            assert.equal(ending.value.get(state).lifecycle, "ENDING");
            return state;
        },
    }, effectInitial);
    const captured = effects.forHost(dependent.state, ending.value);
    assert.deepEqual(members(dependent.state, ending.value), [dependent.value.get(dependent.state)]);

    const state = effects.remove(dependent.state, ending.value);
    assert.deepEqual(members(state, owner), [stable.value.get(state), replacement.value.get(state)]);
    assert.deepEqual(members(state, ending.value), []);
    assert.equal(ending.value.get(state), undefined);
    assert.equal(dependent.value.get(state), undefined);
    assert.equal(captured.find(() => true), dependent.value.get(dependent.state));
    const removed = remove(state, owner, { reason: "SCRIPT" });
    assert.equal(stable.value.get(removed), undefined);
    assert.equal(effects.allowsAdmission(removed, context), true);
});
