// Contract: [effect](../../../../docs/architecture/effect.md).
import test from "node:test";
import assert from "node:assert/strict";
import * as effects from "../../dist/core/effect/index.js";
import { Hooks } from "../../dist/core/hook.js";
import { battle } from "../helpers/battle.js";
import { effectInitial } from "../helpers/effect.js";
import { spawn } from "../helpers/unit.js";

const definition = (id, extras = {}) => ({ id, group: null, initialize: () => ({}), ...extras });
const hookId = (self, name) => `@effect/${self.id}/${name}`;

function register(state, self, name, priority, run, accepts) {
    return effects.setStartedHook(state, effects.ref(self), {
        id: hookId(self, name), priority, accepts,
        invoke: (battle, incoming) => ({ state: run(battle, incoming), value: undefined }),
    });
}

function observe(state, run) {
    return effects.install(state, null, definition("observer", {
        onInstall: (battle, self) => register(battle, self, "observe", 0, run),
    }), effectInitial);
}

test("started sees the installed root before components and activation, and independent scoped effects separately", () => {
    const trace = [];
    const part = definition("part", {
        onInstall(state) { trace.push("part"); return state; },
    });
    const root = effects.composeEffect(definition("root", {
        onInstall(state) { trace.push("install"); return state; },
        onEnable(state) { trace.push("enable"); return state; },
    }), [part]);
    const observer = observe(battle(), (state, incoming) => {
        const self = incoming.get(state);
        assert.equal(self.lifecycle, "INSTALLING");
        trace.push(incoming);
        return state;
    });
    const parent = effects.install(observer.state, null, root, effectInitial);
    const child = effects.install(parent.state, null, definition("derived"), {
        ...effectInitial, scopes: [parent.value],
    });
    assert.deepEqual(trace, [
        "install", parent.value, "part", "enable", child.value,
    ]);
});

test("rejection, renewal, stacking and ending during onInstall produce no extra starts", () => {
    const starts = [];
    const observer = observe(battle(), (state, incoming) => {
        starts.push(incoming);
        return state;
    });
    const denied = effects.setAdmissionRestriction(observer.state, null, {
        id: "deny", group: null, value: { allows: () => false },
    });
    assert.equal(effects.install(denied, null, definition("blocked"), effectInitial).value, null);
    const ended = effects.install(observer.state, null, definition("abort", {
        onInstall: (state, self) => effects.remove(state, effects.ref(self)),
    }), effectInitial);
    assert.equal(ended.value.get(ended.state), undefined);
    assert.deepEqual(starts, []);

    for (const group of [
        { id: "unique", type: "UNIQUE" },
        { id: "renew", type: "EXTEND" },
        { id: "extend", type: "EXTEND_TIME" },
        { id: "stack", type: "STACK", maxCount: 2, maxEffectiveCount: null,
            merge: (current) => current + 1, expirationPolicy: "END", refreshAtMax: false },
    ]) {
        const target = definition(group.id, { group });
        const apply = (state, ticks) => effects.install(state, null, target, {
            ...effectInitial, expiration: effects.duration(ticks),
            ...(group.type === "STACK" ? { stackCount: 1 } : {}),
        });
        const first = apply(observer.state, 2);
        apply(first.state, 5);
        assert.deepEqual(starts, [first.value], group.type);
        starts.length = 0;
    }
});

test("nested installation and removal preserve the old winner until the incoming contender can compete", () => {
    const trace = [];
    const group = { id: "winner", type: "DEFAULT", priority: 0 };
    const old = effects.install(battle(), null, definition("old", {
        group,
        onEnable(state) { trace.push("enabled"); return state; },
        onDisable(state) { trace.push("disabled"); return state; },
    }), effectInitial);
    const strong = definition("strong", { group: { ...group, priority: 1 } });
    const observer = observe(old.state, (state, incoming) => {
        const target = incoming.get(state).definition;
        trace.push(target.id);
        if (target !== strong) return state;
        const nested = effects.install(state, null, definition("nested"), effectInitial);
        state = effects.reconcile(nested.state, null);
        assert.equal(old.value.get(state).lifecycle, "ACTIVE");
        return effects.remove(state, nested.value);
    });
    const winner = effects.install(observer.state, null, strong, effectInitial);
    assert.equal(winner.value.get(winner.state).lifecycle, "ACTIVE");
    const restored = effects.remove(winner.state, winner.value);
    assert.equal(old.value.get(restored).lifecycle, "ACTIVE");
    assert.deepEqual(trace, ["enabled", "strong", "nested", "disabled", "enabled"]);
});

test("started rechecks local registrations and listener eligibility during dispatch", () => {
    const trace = [];
    const host = spawn(battle(), { id: "host", hooks: Hooks.empty() }, [1, 1]);
    const inhibitor = definition("inhibitor");
    const listener = definition("listener", {
        canEnable: (state, self) => !effects.forHost(state, self.ref.host).some(effect =>
            effect.definition === inhibitor,
        ),
        onInstall(state, self) {
            state = register(state, self, "revoke", 3, battle =>
                effects.removeStartedHook(battle, effects.ref(self), hookId(self, "revoked")));
            state = register(state, self, "revoked", 2, () => assert.fail("revoked listener"));
            state = register(state, self, "pause", 1, (battle, incoming) => {
                trace.push(incoming);
                return effects.setEnabled(battle, effects.ref(self), false);
            });
            return register(state, self, "late", 0, () => assert.fail("inactive listener"));
        },
    });
    const installed = effects.install(host.state, host.ref, listener, effectInitial);
    const target = definition("target");
    const other = effects.install(installed.state, null, target, effectInitial);
    const blocked = effects.install(other.state, host.ref, inhibitor, effectInitial);
    assert.deepEqual(trace, []);
    const active = effects.remove(blocked.state, blocked.value);
    const local = effects.install(active, host.ref, target, effectInitial);
    assert.deepEqual(trace, [local.value]);
    const resumed = effects.setEnabled(local.state, installed.value, true);
    const ended = effects.remove(resumed, installed.value);
    effects.install(ended, host.ref, target, effectInitial);
    assert.deepEqual(trace, [local.value]);
});

test("a nested end stops started while the intercepted input is still registered as ENDING", () => {
    const intercepted = definition("intercepted", {
        onEnable() { assert.fail("intercepted effect enabled"); },
    });
    const trigger = effects.install(battle(), null, definition("trigger", {
        onEnd(state) {
            const input = effects.install(state, null, intercepted, effectInitial);
            assert.equal(input.value.get(input.state).lifecycle, "ENDING");
            return input.state;
        },
    }), effectInitial);
    const observer = observe(trigger.state, (state, incoming) => effects.remove(state, incoming));
    const watching = register(observer.state, observer.value.get(observer.state), "later", -1,
        () => assert.fail("intercepted input reached a later listener"));
    const ended = effects.remove(watching, trigger.value);
    assert.equal(effects.forHost(ended, null).some(self => self.definition === intercepted), false);
});
