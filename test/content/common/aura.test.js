// Contract: [Content](../../../docs/architecture/content.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { contactAura, entryAura } from "../../../dist/content/common/aura.js";
import * as effects from "../../../dist/core/effect/index.js";
import { step } from "../../../dist/core/battle/index.js";
import { Hooks } from "../../../dist/core/hook.js";
import { appear } from "../../../dist/core/unit/capability/presence/index.js";
import * as units from "../../../dist/core/unit/index.js";
import { battle } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";

function unit(state, id) {
    return spawn(state, { id, hooks: Hooks.empty() }, [0, 0]);
}

const child = {
    id: "recipient",
    group: { id: "recipient", type: "DEFAULT", priority: 1 },
    initialize: () => ({}),
};

function apply(state, host, definition) {
    return effects.install(state, host, definition, {
        source: host,
        scopes: [],
        enabled: true,
        resistable: false,
        durable: false,
        expiration: { type: "INFINITE" },
    });
}

const eligible = (state, source, target) =>
    state.tick < 2 && source.definition.id === "source" && target.definition.id === "target";

test("entry aura samples existing and new units, removes exact recipients, and resamples only on enable or entry", () => {
    const host = unit(battle(), "source");
    const target = unit(host.state, "target");
    const unrelated = unit(target.state, "unrelated");
    const aura = entryAura("aura", child, eligible);
    const first = apply(unrelated.state, host.ref, aura);
    const second = apply(first.state, host.ref, aura);
    const firstChild = first.value.get(second.state).state.recipients[0];
    const secondChild = second.value.get(second.state).state.recipients[0];
    assert.notEqual(firstChild, secondChild);
    assert.equal(firstChild.get(second.state).lifecycle, "ACTIVE");
    assert.equal(secondChild.get(second.state).lifecycle, "INACTIVE");
    assert.equal(effects.forHost(second.state, unrelated.ref).toArray().length, 0);

    const late = unit(second.state, "target");
    assert.equal(first.value.get(late.state).state.recipients.length, 2);
    assert.equal(second.value.get(late.state).state.recipients.length, 2);

    let state = effects.setEnabled(late.state, first.value, false);
    assert.equal(firstChild.get(state), undefined);
    assert.equal(secondChild.get(state).lifecycle, "ACTIVE");
    assert.equal(first.value.get(state).state.recipients.length, 0);

    state = effects.setEnabled(state, first.value, true);
    assert.equal(first.value.get(state).state.recipients.length, 2);
    const restored = first.value.get(state).state.recipients.find(ref => ref.host === target.ref);
    assert.notEqual(restored, firstChild);
    state = effects.remove(state, restored);
    state = step(state, []);
    assert.equal(restored.get(state), undefined);
    assert.deepEqual(effects.forHost(state, target.ref).map(effects.ref).toArray(), [secondChild]);

    state = step(state, []);
    assert.equal(secondChild.get(state).lifecycle, "ACTIVE");
    const tooLate = unit(state, "target");
    assert.equal(effects.forHost(tooLate.state, tooLate.ref).toArray().length, 0);
    state = effects.remove(tooLate.state, second.value);
    assert.equal(secondChild.get(state), undefined);
    assert.equal(effects.forHost(state, late.ref).toArray().length, 1);
    state = units.remove(state, host.ref, { reason: "RETREAT" });
    assert.equal(effects.forHost(state, late.ref).toArray().length, 0);
});

test("entry aura cleans up a child that disables its parent during installation", () => {
    const host = unit(battle(), "source");
    const first = unit(host.state, "target");
    const second = unit(first.state, "target");
    const interruptingChild = {
        ...child,
        onEnable(state, self) {
            const parent = effects.forHost(state, self.source).find(effect => effect.definition.id === "aura");
            return effects.setEnabled(state, effects.ref(parent), false);
        },
    };
    const aura = entryAura("aura", interruptingChild, eligible);
    const installed = apply(second.state, host.ref, aura);

    assert.equal(installed.value.get(installed.state).lifecycle, "INACTIVE");
    assert.equal(installed.value.get(installed.state).state.recipients.length, 0);
    assert.equal(effects.forHost(installed.state, first.ref).toArray().length, 0);
    assert.equal(effects.forHost(installed.state, second.ref).toArray().length, 0);
    const later = unit(installed.state, "target");
    assert.equal(effects.forHost(later.state, later.ref).toArray().length, 0);
});

test("reentrant re-enable retains the new recipient without publishing a duplicate", () => {
    const host = unit(battle(), "source");
    const target = unit(host.state, "target");
    let toggled = false;
    const interruptingChild = {
        ...child,
        onEnable(state, self) {
            if (toggled) return state;
            toggled = true;
            const parent = effects.forHost(state, self.source).find(effect => effect.definition.id === "aura");
            const identity = effects.ref(parent);
            return effects.setEnabled(effects.setEnabled(state, identity, false), identity, true);
        },
    };
    const result = apply(target.state, host.ref, entryAura("aura", interruptingChild, eligible));
    assert.equal(result.value.get(result.state).lifecycle, "ACTIVE");
    assert.equal(result.value.get(result.state).state.recipients.length, 1);
    assert.equal(effects.forHost(result.state, target.ref).toArray().length, 1);
});

function spatialUnit(state, id, position) {
    return spawn(state, { id, hooks: Hooks.empty(), presence: {} }, position);
}

const overlapping = state => units.all(state).filter(target => target.position[0] === 1);

test("a contact retries entry eligibility but does not replace refused or ended children until exit and reentry", () => {
    const host = spatialUnit(battle(), "source", [0, 0]);
    const first = spatialUnit(host.state, "first", [1, 0]);
    const late = spatialUnit(first.state, "late", [1, 1]);
    const denied = spatialUnit(late.state, "denied", [1, 2]);
    const rule = { id: "deny-child", group: null, value: { allows: () => false } };
    let state = effects.setAdmissionRestriction(denied.state, denied.ref, rule);
    const aura = contactAura("area", child, overlapping, (state, _, target) =>
        target.definition.id === "first" ? state.tick < 1
            : target.definition.id !== "late" || state.tick >= 1);
    const result = apply(state, host.ref, aura);
    state = result.state;

    const firstChild = effects.ref(effects.forHost(state, first.ref).find(() => true));
    assert.equal(effects.forHost(state, late.ref).some(() => true), false);
    assert.equal(effects.forHost(state, denied.ref).some(() => true), false);
    state = step(step(effects.removeAdmissionRestriction(state, denied.ref, rule.id), []), []);
    const lateChild = effects.ref(effects.forHost(state, late.ref).find(() => true));
    assert.equal(firstChild.get(state).lifecycle, "ACTIVE");
    assert.equal(effects.forHost(state, denied.ref).some(() => true), false);

    state = step(effects.remove(state, lateChild), []);
    assert.equal(effects.forHost(state, late.ref).some(() => true), false);
    state = step(units.update(state, denied.ref, appear([2, 2])), []);
    state = step(units.update(state, denied.ref, appear([1, 2])), []);
    assert.equal(effects.forHost(state, denied.ref).some(() => true), true);
    state = effects.remove(state, result.value);
    assert.equal(firstChild.get(state), undefined);
    assert.equal(effects.forHost(state, denied.ref).some(() => true), false);
});

test("a contact refresh cannot publish its old candidate list after a synchronous disable and reenable", () => {
    const host = spatialUnit(battle(), "source", [0, 0]);
    const first = spatialUnit(host.state, "first", [1, 0]);
    const second = spatialUnit(first.state, "second", [1, 1]);
    let toggled = false;
    const interruptingChild = {
        ...child,
        onEnable(state, self) {
            if (toggled) return state;
            toggled = true;
            state = units.update(state, second.ref, appear([2, 1]));
            const parent = effects.forHost(state, self.source).find(effect => effect.definition.id === "area");
            const identity = effects.ref(parent);
            return effects.setEnabled(effects.setEnabled(state, identity, false), identity, true);
        },
    };

    const result = apply(second.state, host.ref, contactAura("area", interruptingChild, overlapping, () => true));
    assert.equal(result.value.get(result.state).lifecycle, "ACTIVE");
    assert.equal(effects.forHost(result.state, first.ref).toArray().length, 1);
    assert.equal(effects.forHost(result.state, second.ref).toArray().length, 0);
});
