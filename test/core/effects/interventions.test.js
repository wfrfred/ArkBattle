// Contract: [Effect](../../../docs/architecture/effect.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../../helpers/battle.js";
import { attribute } from "../../helpers/attribute.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as units from "../../../dist/core/unit/index.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import { stun, cold, frozen, applyCold } from "../../../dist/core/effects/control.js";
import {
    stunImmunity, stunAnti, coldAnti, frozenAnti,
    stunPurification, resistableAnti,
} from "../../../dist/core/effects/immunity.js";
import { resistance } from "../../../dist/core/effects/resistance.js";
import { palsying } from "../../../dist/core/effects/elemental/neural.js";

const initial = { source: null, scopes: [], expiration: { type: "INFINITE" }, enabled: true, resistable: false };
const timed = (ticks, resistable = false) => ({ ...initial, resistable, expiration: { type: "DURATION", duration: ticks, remaining: ticks, rate: [] } });
const simple = (id, extra = {}) => ({ id, group: null, initialize: () => ({}), ...extra });
const suppress = (state, host, definitions) => effects.setEnableRestriction(state, host, {
    id: "test-suppression", group: null,
    value: { allows: (_battle, { self }) => !definitions.includes(self.definition) },
});

function fixture(actionDefinitions = []) {
    const state = battle([{
        hooks: Hooks.empty(), initial: {}, position: [1, 1],
        definition: {
            id: "controlled", hooks: Hooks.empty(),
            action: { speed: attribute(100, 20), interval: attribute(10), definitions: actionDefinitions },
        },
    }]);
    return { state, host: units.ref(get(state, 0)) };
}

function tick(state) {
    return effects.advance({ ...state, tick: state.tick + 1 });
}

function instance(state, host, definition) {
    return effects.forHost(state, host).find(effect => effect.definition === definition);
}

test("ordinary resistance accelerates only resistable roots, using strongest raw ratio without stacking or inactive fallback", () => {
    const { state, host } = fixture();
    const status = effects.install(state, host, stun, timed(20, true));
    const fixed = effects.install(status.state, host, simple("fixed"), timed(20));
    const low = effects.install(fixed.state, host, resistance(0.25), initial);
    const high = effects.install(low.state, host, resistance(0.5), initial);
    let current = tick(high.state);
    assert.equal(status.value.get(current).expiration.remaining, 18);
    assert.equal(fixed.value.get(current).expiration.remaining, 19);
    assert.equal(low.value.get(current).lifecycle, "INACTIVE");
    current = effects.setEnabled(current, high.value, false);
    current = tick(current);
    assert.equal(status.value.get(current).expiration.remaining, 17);
    assert.equal(low.value.get(current).lifecycle, "INACTIVE");
    current = effects.remove(current, high.value);
    current = tick(current);
    assert.equal(status.value.get(current).expiration.remaining, 17 - 1 / 0.75);
    assert.equal(low.value.get(current).lifecycle, "ACTIVE");
    current = effects.remove(current, low.value);
    const before = status.value.get(current).expiration.remaining;
    current = tick(current);
    assert.equal(status.value.get(current).expiration.remaining, before - 1);
    const max = effects.install(current, host, resistance(1), initial);
    const long = effects.install(max.state, host, stun, timed(2000, true));
    current = tick(long.state);
    assert.equal(long.value.get(current).expiration.remaining, 1000);
    assert.throws(() => resistance(-0.1), RangeError);
    assert.throws(() => resistance(1.1), RangeError);
});

test("immunity suppresses only matching behavior, including components, and restores still-live instances after last source ends", () => {
    const { state, host } = fixture();
    const parent = effects.composeEffect(simple("combined"), [stun, cold.PAIR]);
    const root = effects.install(state, host, parent, timed(10));
    const [stunPart, coldPart] = [...effects.componentsOf(root.state, root.value)].map(effects.ref);
    const first = effects.install(root.state, host, stunImmunity, initial);
    const second = effects.install(first.state, host, stunImmunity, initial);
    const standalone = effects.install(second.state, host, stun, timed(7, true));
    const resistant = effects.install(standalone.state, host, resistance(0.5), initial);
    let current = tick(resistant.state);
    assert.equal(root.value.get(current).lifecycle, "ACTIVE");
    assert.equal(root.value.get(current).expiration.remaining, 9);
    assert.equal(stunPart.get(current).lifecycle, "INACTIVE");
    assert.equal(stunPart.get(current).enabled, true);
    assert.equal(coldPart.get(current).lifecycle, "ACTIVE");
    assert.equal(standalone.value.get(current).expiration.remaining, 5);
    assert.equal(standalone.value.get(current).lifecycle, "INACTIVE");
    current = effects.remove(current, first.value);
    assert.equal(stunPart.get(current).lifecycle, "INACTIVE");
    current = effects.remove(current, second.value);
    assert.equal(stunPart.get(current).lifecycle, "ACTIVE");
    assert.equal(standalone.value.get(current).lifecycle, "ACTIVE");
});

test("anti rejects and purges complete roots using declared mechanism identity, including absent components and independently derived effects", () => {
    const { state, host } = fixture();
    const parent = effects.composeEffect(simple("combined"), [stun, cold.REFRESH]);
    const root = effects.install(state, host, parent, initial);
    const part = effects.ref(instance(root.state, host, stun));
    const endedPart = effects.remove(root.state, part);
    const independentParent = effects.install(endedPart, host, simple("derived-parent"), initial);
    const child = effects.install(independentParent.state, host, stun, { ...initial, scopes: [independentParent.value] });
    const anti = effects.install(child.state, host, stunAnti, initial);
    let current = anti.state;
    assert.equal(root.value.get(current), undefined);
    assert.equal(instance(current, host, cold.REFRESH), undefined);
    assert.equal(child.value.get(current), undefined);
    assert.equal(independentParent.value.get(current).lifecycle, "ACTIVE");
    assert.equal(effects.install(current, host, parent, initial).state, current);
    assert.equal(effects.install(current, host, stun, initial).value, null);
    current = effects.remove(current, anti.value);
    assert.notEqual(effects.install(current, host, parent, initial).value, null);
});

test("anti purges weaker DEFAULT roots before a disabled stronger winner and stops if its own provider ends reentrantly", () => {
    const { state, host } = fixture();
    const enabled = [];
    const definition = (id, priority, onEnd) => effects.composeEffect(simple(id, {
        group: { id: "ranked-stun", type: "DEFAULT", priority },
        onEnable(current) { enabled.push(id); return current; },
        ...(onEnd ? { onEnd } : {}),
    }), [stun]);
    const high = effects.install(state, host, definition("strong", 10), { ...initial, enabled: false });
    const weak = effects.install(high.state, host, definition("weak", 1), initial);
    const same = effects.install(weak.state, host, definition("same", 10), initial);
    const purged = effects.install(same.state, host, stunAnti, initial);
    assert.deepEqual(enabled, []);
    for (const reference of [high.value, weak.value, same.value]) assert.equal(reference.get(purged.state), undefined);

    const retained = effects.install(state, host, definition("retained", 1), initial);
    const weaker = effects.install(retained.state, host, definition("weaker", 0, current =>
        effects.remove(current, effects.ref(instance(current, host, stunAnti)))), initial);
    const interrupted = effects.install(weaker.state, host, stunAnti, initial);
    assert.equal(weaker.value.get(interrupted.state), undefined);
    assert.equal(interrupted.value.get(interrupted.state), undefined);
    assert.equal(retained.value.get(interrupted.state).lifecycle, "ACTIVE");
});

test("instant purification clears inactive and composite roots without maintaining admission denial", () => {
    const { state, host } = fixture();
    const inactive = effects.install(state, host, stun, { ...initial, enabled: false });
    const combined = effects.install(inactive.state, host, effects.composeEffect(simple("combined"), [stun]), initial);
    const purify = effects.install(combined.state, host, stunPurification, timed(0));
    assert.equal(purify.value.get(purify.state), undefined);
    assert.equal(inactive.value.get(purify.state), undefined);
    assert.equal(combined.value.get(purify.state), undefined);
    assert.notEqual(effects.install(purify.state, host, stun, initial).value, null);
});

test("anti can clear an INSTALLING root before its declared component is installed", () => {
    const { state, host } = fixture();
    let enabled = false;
    const root = effects.composeEffect(simple("installing-root", {
        onInstall: current => effects.install(current, host, stunAnti, initial).state,
        onEnable(current) { enabled = true; return current; },
    }), [stun]);
    const result = effects.install(state, host, root, initial);
    assert.equal(result.value.get(result.state), undefined);
    assert.equal(instance(result.state, host, stun), undefined);
    assert.equal(instance(result.state, host, stunAnti).lifecycle, "ACTIVE");
    assert.equal(enabled, false);
});

test("forced status resistance denies marked applications, including infinite roots, but does not infer classification or purge old effects", () => {
    const { state, host } = fixture();
    const existing = effects.install(state, host, stun, timed(10, true));
    const anti = effects.install(existing.state, host, resistableAnti, initial);
    assert.equal(existing.value.get(anti.state).lifecycle, "ACTIVE");
    assert.equal(effects.install(anti.state, host, simple("marked"), { ...initial, resistable: true }).value, null);
    assert.notEqual(effects.install(anti.state, host, effects.composeEffect(simple("combined"), [stun]), initial).value, null);
    assert.notEqual(effects.install(anti.state, host, palsying, { ...initial, expiration: { type: "DEADLINE", tick: 15 } }).value, null);
    const normal = effects.remove(anti.state, anti.value);
    assert.notEqual(effects.install(normal, host, stun, timed(10, true)).value, null);
});

test("PALSYING is distinct from stun and is not shortened by status resistance", () => {
    const { state, host } = fixture();
    const anti = effects.install(state, host, stunAnti, initial);
    const resisted = effects.install(anti.state, host, resistance(1), initial);
    const pal = effects.install(resisted.state, host, palsying, { ...initial, expiration: { type: "DEADLINE", tick: 2 } });
    let current = tick(pal.state);
    assert.equal(pal.value.get(current).lifecycle, "ACTIVE");
    current = tick(current);
    assert.equal(pal.value.get(current), undefined);
});

test("cold admission protects old states before conversion and refresh, and conversion preserves fractional duration budget", () => {
    const { state, host } = fixture();
    const resisted = effects.install(state, host, resistance(0.25), initial);
    let current = applyCold(resisted.state, host, null, 6, "PAIR");
    current = tick(current);
    const prior = effects.ref(instance(current, host, cold.PAIR));
    const remaining = prior.get(current).expiration.remaining;
    const rejected = effects.install(current, host, frozenAnti, initial);
    assert.equal(applyCold(rejected.state, host, null, 2, "PAIR"), rejected.state);
    assert.equal(prior.get(rejected.state).expiration.remaining, remaining);
    current = effects.remove(rejected.state, rejected.value);
    current = applyCold(current, host, null, 2, "PAIR");
    assert.equal(instance(current, host, frozen.PAIR).expiration.remaining, remaining);
    assert.equal(prior.get(current), undefined);
    current = applyCold(current, host, null, 2, "REFRESH");
    current = applyCold(current, host, null, 2, "REFRESH");
    const frozenRef = effects.ref(instance(current, host, frozen.REFRESH));
    current = effects.setAdmissionRestriction(current, host, { id: "test", group: null, value: { allows: (_battle, { definition }) => definition !== frozen.REFRESH } });
    assert.equal(applyCold(current, host, null, 8, "REFRESH"), current);
    assert.equal(frozenRef.get(current).expiration.remaining, 2);
});

test("cold/frozen interventions match both modes but do not convert internal components", () => {
    const { state, host } = fixture();
    const root = effects.install(state, host, effects.composeEffect(simple("combined"), [cold.PAIR, frozen.REFRESH]), initial);
    let current = applyCold(root.state, host, null, 5, "PAIR");
    assert.equal(effects.forHost(current, host).filter(effect => effect.definition === cold.PAIR).toArray().length, 2);
    assert.equal(instance(current, host, frozen.PAIR), undefined);
    current = applyCold(current, host, null, 4, "REFRESH");
    assert.notEqual(instance(current, host, cold.REFRESH), undefined);
    current = suppress(current, host, [cold.PAIR, cold.REFRESH, frozen.REFRESH]);
    assert.equal(root.value.get(current).lifecycle, "ACTIVE");
    assert.ok(effects.forHost(current, host).filter(effect => [cold.PAIR, cold.REFRESH, frozen.REFRESH].includes(effect.definition)).toArray().every(effect => effect.lifecycle === "INACTIVE"));
    current = effects.install(current, host, coldAnti, initial).state;
    assert.equal(root.value.get(current), undefined);
    assert.equal(instance(current, host, cold.PAIR), undefined);
    assert.equal(instance(current, host, cold.REFRESH), undefined);
});

for (const mechanism of [stun, frozen.PAIR]) {
    test(`${mechanism.id} interruption rechecks provider after first action end suppresses it`, () => {
        function action(id, onEnd) {
            return { id, tags: [], applyWay: "NONE", period: { type: "FIXED", ticks: 0 },
                initialize: current => ({ state: current, value: {} }), prepare: current => ({ state: current, value: {} }),
                onTick: current => current, onEnd };
        }
        const first = action("first", (current, source) => mechanism === stun
            ? effects.install(current, source, stunImmunity, initial).state
            : suppress(current, source, [mechanism]));
        const second = action("second", current => current);
        const { state, host } = fixture([first, second]);
        const one = actions.start(state, actions.ref(host.get(state).action.actions.get(first)));
        const two = actions.start(one.state, actions.ref(host.get(one.state).action.actions.get(second)));
        const result = effects.install(two.state, host, mechanism, timed(10, true));
        assert.equal(one.value.get(result.state), undefined);
        assert.equal(two.value.get(result.state).lifecycle, "ACTIVE");
        assert.equal(result.value.get(result.state).lifecycle, "INACTIVE");
    });
}
