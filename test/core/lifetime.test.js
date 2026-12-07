// Contract: [lifetime](../../docs/architecture/lifetime.md).
import { attribute as defineAttribute, vitality as defineVitality, elemental as defineElemental } from "../helpers/attribute.js";
import { Hooks } from "../../dist/core/hook.js";
import * as unitLifecycle from "../../dist/core/unit/hook.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../helpers/battle.js";
import * as units from "../../dist/core/unit/index.js";
import { remove } from "../../dist/core/unit/operations.js";
import * as lifetimes from "../../dist/core/lifetime/index.js";
import * as effects from "../../dist/core/effect/index.js";
import * as actions from "../../dist/core/unit/capability/action/index.js";
import * as skills from "../../dist/core/unit/capability/skill/index.js";
import * as elemental from "../../dist/core/unit/capability/elemental/index.js";
import * as epDamage from "../../dist/core/battle/resource/ep/damage/index.js";
import { allyBursts } from "../../dist/core/effects/elemental/index.js";
import { effectInitial } from "../helpers/effect.js";

test("Skill and elemental recovery end notifications observe cleared state while the owner is ENDING", () => {
    const observed = [];
    const program = {
        id: "active-until-departure",
        initialize: state => ({ state, value: {} }),
        sp: { initial: 1, capacity: 1, recovery: { type: "NONE" }, recoverySpeed: defineAttribute(0), recoveryMultiplier: defineAttribute(1) },
        activation: { trigger: "MANUAL", ignoreRestrictions: [], requirement: 1, cost: 1, initialize: () => ({ state: {}, duration: { type: "INFINITE" } }) },
    };
    const definition = {
        id: "owner",
        vitality: defineVitality(10000),
        elemental: defineElemental(allyBursts),
        skill: { definition: program },
        hooks: Hooks.empty()
            .set(skills.activationEnded, {
                priority: 0,
                id: "activation-ended",
                invoke(state, { host }) {
                    const current = host.get(state);
                    assert.equal(current.skill.activation, null);
                    observed.push(["activation", current.lifecycle]);
                    return { state, value: undefined };
                },
            })
            .set(elemental.recoveryEnded, {
                priority: 0,
                id: "recovery-ended",
                invoke(state, { host, event }) {
                    const current = host.get(state);
                    assert.equal(current.elemental.recovery, null);
                    assert.deepEqual(current.elemental.ep, elemental.elementValues(0));
                    assert.deepEqual(event.end, { type: "CANCELLED", reason: "SCRIPT" });
                    assert.equal(event.recovery.ref.get(state), undefined);
                    observed.push(["recovery", current.lifecycle]);
                    return { state, value: undefined };
                },
            }),
    };
    let state = battle([{ hooks: Hooks.empty(), initial: {}, definition, position: [1, 1] }]);
    const owner = units.ref(units.all(state).find(() => true));
    const activated = skills.activate(state, skills.ref(owner.get(state).skill), null);
    assert.notEqual(activated.value, null);
    const request = { source: null, target: owner, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", parameters: { type: "NEURAL", power: 1000 } };
    const burst = epDamage.applyDamage(request, epDamage.calculateDamage(activated.state, request, null), null);
    assert.notEqual(burst.value.application.burst, null);
    state = remove(burst.state, owner, { reason: "SCRIPT" });
    assert.equal(owner.get(state), undefined);
    assert.deepEqual(observed.sort(), [["activation", "ENDING"], ["recovery", "ENDING"]]);
});

test("a node waits for dependent finalizers and repeated requests preserve the first reason", () => {
    const calls = [];
    let state = battle([
        {
            hooks: Hooks.empty(),
            initial: {},
            definition: {
                id: "owner",
                hooks: Hooks.empty().set(unitLifecycle.removed, {
                        priority: 0,
                        id: "observe-removal",

                        invoke(current, departure) {
                            assert.equal(departure.reason, "DEATH");
                            assert.equal(units.ref(departure.unit).get(current), undefined);
                            calls.push("owner-left");
                            return { state: current, value: undefined };
                        },
                    }),
            },
            position: [0, 0],
        },
    ]);
    const owner = units.ref(units.all(state).find(() => true));
    const installed = effects.install(state, owner, {
        id: "parent",
        group: null,
        initialize: () => ({ total: 0 }),
        onDisable(current, self) {
            calls.push("parent-disabled");
            return effects.setState(current, effects.ref(self), { total: 1 });
        },
        onEnd(current, self, reason) {
            assert.equal(reason, "FIRST");
            assert.equal(self.state.total, 3);
            assert.equal(owner.get(current).lifecycle, "ENDING");
            calls.push("parent-ended");
            return remove(current, owner, { reason: "SCRIPT" });
        },
    }, effectInitial);
    const parent = installed.value;
    const child = effects.install(
        installed.state,
        owner,
        {
            id: "child",
            group: null,
            initialize: () => ({}),
            onEnd(current, _self, reason) {
                assert.equal(reason, "CANCELLED");
                current = effects.remove(current, parent, "SECOND");
                current = remove(current, owner, { reason: "DEATH", killer: null });
                assert.equal(owner.get(current).lifecycle, "ENDING");
                assert.equal(parent.get(current).lifecycle, "ENDING");
                const previous = parent.get(current);
                current = effects.setState(current, parent, { total: previous.state.total + 2 });
                calls.push("child-ended");
                return current;
            },
        },
        { ...effectInitial, scopes: [parent] },
    );
    state = child.state;
    assert.throws(() => lifetimes.bind(state, parent, child.value), TypeError);

    const detached = effects.install(state, owner, {
        id: "detached",
        group: null,
        initialize: () => ({}),
        onEnd(current) {
            calls.push("detached-ended");
            return current;
        },
    }, { ...effectInitial, scopes: [parent] });
    state = lifetimes.unbind(detached.state, detached.value, parent);
    const after = effects.remove(state, parent, "FIRST");

    assert.deepEqual(calls, ["parent-disabled", "child-ended", "parent-ended", "detached-ended", "owner-left"]);
    assert.equal(owner.get(after), undefined);
});

test("defer executes immediately outside a settlement", () => {
    const state = battle([{ hooks: Hooks.empty(), initial: {}, definition: { id: "owner", hooks: Hooks.empty() }, position: [0, 0] }]);
    const owner = units.ref(units.all(state).find(() => true));

    const result = lifetimes.defer(state, current => remove(current, owner, { reason: "SCRIPT" }));

    assert.equal(owner.get(result), undefined);
});

test("defer waits for finalizers and flushes in registration order across new settlements", () => {
    const calls = [];
    const initial = battle([
        {
            hooks: Hooks.empty(),
            initial: {},
            definition: {
                id: "owner",
                hooks: Hooks.empty().set(unitLifecycle.removed, {
                    priority: 0,
                    id: "defer-b",
                    invoke(current) {
                        calls.push("owner-removed");
                        return {
                            state: lifetimes.defer(current, next => {
                                assert.equal(nested.get(next), undefined);
                                calls.push("B");
                                return remove(next, last, { reason: "SCRIPT" });
                            }),
                            value: undefined,
                        };
                    },
                }),
            },
            position: [0, 0],
        },
        {
            hooks: Hooks.empty(),
            initial: {},
            definition: {
                id: "nested",
                hooks: Hooks.empty().set(unitLifecycle.removed, {
                    priority: 0,
                    id: "defer-c",
                    invoke(current) {
                        calls.push("nested-removed");
                        return {
                            state: lifetimes.defer(current, next => {
                                assert.equal(last.get(next), undefined);
                                calls.push("C");
                                return next;
                            }),
                            value: undefined,
                        };
                    },
                }),
            },
            position: [1, 0],
        },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "last", hooks: Hooks.empty() }, position: [2, 0] },
    ]);
    const [owner, nested, last] = [...units.all(initial)].map(units.ref);
    const installed = effects.install(initial, owner, {
        id: "defer-a",
        group: null,
        initialize: () => ({}),
        onEnd(current) {
            calls.push("effect-ended");
            return lifetimes.defer(current, next => {
                assert.equal(owner.get(next), undefined);
                calls.push("A-start");
                const removed = remove(next, nested, { reason: "SCRIPT" });
                assert.equal(nested.get(removed), undefined);
                calls.push("A-end");
                return lifetimes.defer(removed, latest => {
                    calls.push("D");
                    return latest;
                });
            });
        },
    }, effectInitial);

    const result = remove(installed.state, owner, { reason: "SCRIPT" });
    assert.deepEqual(calls, [
        "effect-ended", "owner-removed", "A-start", "nested-removed", "A-end", "B", "C", "D",
    ]);
    assert.deepEqual([...units.all(result)], []);
});

test("an ending ancestor freezes dependency edges before its active Action execution receives the end request", () => {
    let execution;
    let attached;
    let attempted = "not attempted";
    let businessCalls = 0;
    const program = {
        id: "channel",
        normalAttack: false, tags: [],
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 1 },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({ state, value: {} }),
        onTick: state => state,
    };
    const dependent = {
        id: "late-dependent",
        group: null,
        initialize: () => ({}),
        onInstall(state) {
            businessCalls++;
            return state;
        },
    };
    let state = battle([
        {
            hooks: Hooks.empty(),
            initial: {},
            definition: {
                id: "source",
                action: { speed: defineAttribute(100, 20), interval: defineAttribute(10),
                    engagementAttack: null, definitions: [program],
                },
                hooks: Hooks.empty().set(unitLifecycle.removing, {
                        priority: 0,
                        id: "bind-during-departure",

                        invoke(current) {
                            assert.equal(
                                execution.get(current).lifecycle,
                                "ACTIVE",
                            );
                            const recipient = units
                                .all(current)
                                .find((unit) => unit.definition.id === "recipient");
                            current = lifetimes.unbind(current, attached, execution);
                            const installed = effects.install(
                                current,
                                units.ref(recipient),
                                dependent,
                                {
                                    ...effectInitial,
                                    scopes: [execution],
                                },
                            );
                            attempted = installed.value;
                            return { state: installed.state, value: undefined };
                        },
                    }),
            },
            position: [0, 0],
        },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "recipient", hooks: Hooks.empty() }, position: [1, 0] },
    ]);
    const source = units.all(state).find((unit) => unit.definition.id === "source");
    const started = actions.start(state, actions.ref(source.action.actions.get(program)));
    assert.notEqual(started.value, null);
    execution = started.value;
    const recipient = units.all(started.state).find((unit) => unit.definition.id === "recipient");
    const installed = effects.install(started.state, units.ref(recipient), {
        id: "attached", group: null, initialize: () => ({}),
    }, { ...effectInitial, scopes: [execution] });
    assert.notEqual(installed.value, null);
    attached = installed.value;

    const after = remove(installed.state, units.ref(source), { reason: "DEATH", killer: null });

    assert.equal(attempted, null);
    assert.equal(businessCalls, 0);
    assert.equal(
        effects.forHost(after, units.ref(recipient)).toArray().length,
        0,
    );
    assert.equal(execution.get(after), undefined);
});

function trackedLifetime(state, id, calls, scopes = [], callbacks = {}) {
    return effects.install(state, null, {
        id,
        group: null,
        initialize: () => ({}),
        onDisable(current, self) {
            const ref = effects.ref(self);
            assert.ok(current.lifetime.nodes.get(ref).ending);
            assert.ok(current.lifetime.endings.includes(ref));
            calls.push(`prepare ${id}`);
            return callbacks.prepare?.(current, self) ?? current;
        },
        onEnd(current, self, reason) {
            const ref = effects.ref(self);
            const node = current.lifetime.nodes.get(ref);
            assert.ok(node.ending);
            assert.ok(current.lifetime.endings.includes(ref));
            for (const dependency of node.dependencies) {
                assert.ok(current.lifetime.nodes.get(dependency).dependents.includes(ref));
            }
            calls.push(`finalize ${id}`);
            return callbacks.finalize?.(current, self, reason) ?? current;
        },
    }, { ...effectInitial, scopes });
}

test("dynamic bind preserves registration order for depth-first requests and topology-aware finalization", () => {
    const calls = [];
    const a = trackedLifetime(battle(), "A", calls);
    const b = trackedLifetime(a.state, "B", calls);
    const c = trackedLifetime(b.state, "C", calls, [a.value]);
    const d = trackedLifetime(c.state, "D", calls, [b.value]);
    const before = d.state;
    const bound = lifetimes.bind(before, b.value, a.value);
    assert.equal(bound.value, true);
    assert.equal(lifetimes.bind(bound.state, b.value, a.value).state, bound.state);
    const detached = lifetimes.unbind(bound.state, b.value, a.value);
    assert.deepEqual(detached.lifetime.nodes.get(a.value).dependents, [c.value]);
    const rebound = lifetimes.bind(detached, b.value, a.value);
    assert.equal(rebound.value, true);
    assert.deepEqual(rebound.state.lifetime.nodes.get(a.value).dependents, [b.value, c.value]);
    assert.deepEqual(rebound.state.lifetime.nodes.get(b.value).dependencies, [a.value]);
    assert.deepEqual([...rebound.state.lifetime.nodes.keys()], [a.value, b.value, c.value, d.value]);
    assert.deepEqual(before.lifetime.nodes.get(a.value).dependents, [c.value]);
    assert.deepEqual(before.lifetime.nodes.get(b.value).dependencies, []);

    const after = effects.remove(rebound.state, a.value);
    assert.deepEqual(calls, [
        "prepare A", "prepare B", "prepare D", "prepare C",
        "finalize D", "finalize B", "finalize C", "finalize A",
    ]);
    assert.equal(after.lifetime.nodes.size, 0);
    assert.deepEqual(after.lifetime.endings, []);
});

test("Prepare reentry preserves the first accepted request order and reason", () => {
    const calls = [];
    const a = trackedLifetime(battle(), "A", calls, [], {
        prepare(current) {
            assert.deepEqual(current.lifetime.endings, [a.value]);
            const next = effects.remove(current, c.value, "REQUESTED");
            assert.deepEqual(next.lifetime.endings, [a.value, c.value]);
            return next;
        },
    });
    const b = trackedLifetime(a.state, "B", calls, [a.value]);
    const c = trackedLifetime(b.state, "C", calls, [a.value], {
        finalize(current, _self, reason) {
            assert.equal(reason, "REQUESTED");
            return current;
        },
    });
    const d = trackedLifetime(c.state, "D", calls, [b.value]);

    const after = effects.remove(d.state, a.value);
    assert.deepEqual(calls, [
        "prepare A", "prepare C", "prepare B", "prepare D",
        "finalize C", "finalize D", "finalize B", "finalize A",
    ]);
    assert.equal(after.lifetime.nodes.size, 0);
    assert.deepEqual(after.lifetime.endings, []);
});

test("Finalize reentry retains dependency edges until return and then picks the earliest ready request", () => {
    const calls = [];
    const a = trackedLifetime(battle(), "A", calls, [], {
        prepare(current) {
            assert.deepEqual(current.lifetime.endings, [b.value, a.value]);
            assert.deepEqual(current.lifetime.nodes.get(a.value).dependents, [b.value]);
            return effects.remove(current, c.value);
        },
        finalize(current) {
            assert.equal(current.lifetime.nodes.has(b.value), false);
            assert.deepEqual(current.lifetime.endings, [a.value, c.value, d.value]);
            assert.deepEqual(current.lifetime.nodes.get(a.value).dependents, []);
            return current;
        },
    });
    const b = trackedLifetime(a.state, "B", calls, [a.value], {
        finalize(current) {
            current = effects.remove(current, a.value);
            current = effects.remove(current, d.value);
            assert.deepEqual(current.lifetime.endings, [b.value, a.value, c.value, d.value]);
            assert.ok(current.lifetime.nodes.get(b.value).ending);
            assert.deepEqual(current.lifetime.nodes.get(a.value).dependents, [b.value]);
            assert.equal(a.value.get(current).lifecycle, "ENDING");
            return current;
        },
    });
    const c = trackedLifetime(b.state, "C", calls);
    const d = trackedLifetime(c.state, "D", calls);

    const after = effects.remove(d.state, b.value);
    assert.deepEqual(calls, [
        "prepare B", "finalize B", "prepare A", "prepare C", "prepare D",
        "finalize A", "finalize C", "finalize D",
    ]);
    assert.equal(after.lifetime.nodes.size, 0);
    assert.deepEqual(after.lifetime.endings, []);
});
