// Contract: [Effect](../../../docs/architecture/effect.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { Hooks } from "../../../dist/core/hook.js";
import * as effects from "../../../dist/core/effect/index.js";
import { berserk, attackSpeed, resistance, spRecovery } from "../../../dist/core/effects/berserk.js";
import { resolveSpeed } from "../../../dist/core/unit/capability/action/index.js";
import { resolveResistance } from "../../../dist/core/unit/capability/vitality/index.js";
import { resolveRecoverySpeed } from "../../../dist/core/unit/capability/skill/index.js";
import { ref, remove } from "../../../dist/core/unit/index.js";
import { step } from "../../../dist/core/battle/index.js";
import { battle, get } from "../../helpers/battle.js";
import { vitality } from "../../helpers/attribute.js";
import { effectInitial } from "../../helpers/effect.js";
import { actionCapability } from "../../helpers/actions.js";
import { damage, parameters } from "../../helpers/vitality.js";
import { definition as skillDefinition } from "../../helpers/skill.js";

const actor = (x) => ({
    definition: { id: "actor", hooks: Hooks.empty(), vitality: vitality(100), action: actionCapability() },
    hooks: Hooks.empty(), position: [x, 1], initial: {},
});
const advance = (state, tick) => {
    while (state.tick < tick) state = step(state, []);
    return state;
};
const hurt = (state, target, amount) => damage(state, { source: null, target, parameters: parameters(amount, "TRUE") }).state;

test("berserk waits for the sampling period, uses real HP and retains fractional Tick phase", () => {
    let state = battle([actor(1)]);
    const host = ref(get(state, 0));
    state = hurt(state, host, 20);
    const installed = effects.install(state, host, berserk(attackSpeed, { maxBonus: 100, minHpRatio: 0.5, sample: "HOST" }), effectInitial);
    state = advance(installed.state, 8);
    assert.equal(resolveSpeed(host.get(state)), 100);
    state = advance(state, 9);
    assert.equal(resolveSpeed(host.get(state)), 140);
    state = hurt(state, host, 10);
    state = advance(state, 15);
    assert.equal(resolveSpeed(host.get(state)), 140);
    state = advance(state, 16);
    assert.equal(resolveSpeed(host.get(state)), 160);
    state = hurt(state, host, 30);
    state = advance(state, 24);
    assert.equal(resolveSpeed(host.get(state)), 200);
    state = effects.remove(state, installed.value);
    assert.equal(resolveSpeed(host.get(state)), 100);
});

test("same-attribute berserk uses earliest installation, different attributes coexist, and source loss never grants a bonus", () => {
    let state = battle([actor(1), actor(2)]);
    const host = ref(get(state, 0));
    const source = ref(get(state, 1));
    state = hurt(state, source, 40);
    const first = effects.install(state, host, berserk(attackSpeed, { maxBonus: 10, minHpRatio: 0.5, sample: "HOST" }), effectInitial);
    const second = effects.install(first.state, host, berserk(attackSpeed, { maxBonus: 100, minHpRatio: 0.5, sample: "SOURCE" }), { ...effectInitial, source });
    const other = effects.install(second.state, host, berserk(resistance, { maxBonus: 50, minHpRatio: 0.5, sample: "SOURCE" }), { ...effectInitial, source, scopes: [source] });
    state = advance(other.state, 9);
    assert.equal(resolveSpeed(host.get(state)), 100);
    assert.equal(second.value.get(state).lifecycle, "INACTIVE");
    assert.equal(resolveResistance(state, host.get(state)), 40);
    state = effects.remove(state, first.value);
    state = advance(state, 18);
    assert.equal(resolveSpeed(host.get(state)), 180);
    state = effects.setEnabled(state, second.value, false);
    assert.equal(resolveSpeed(host.get(state)), 100);
    state = advance(state, 40);
    state = effects.setEnabled(state, second.value, true);
    assert.equal(resolveSpeed(host.get(state)), 180);
    state = remove(state, source, { reason: "SCRIPT" });
    assert.equal(other.value.get(state), undefined);
    assert.equal(resolveResistance(state, host.get(state)), 0);
    state = advance(state, 50);
    assert.equal(resolveSpeed(host.get(state)), 100);
});

test("SP recovery berserk contributes a sampled addition to natural recovery speed", () => {
    const initial = actor(1);
    let state = battle([{ ...initial, definition: { ...initial.definition, skill: { definition: skillDefinition() } } }]);
    const host = ref(get(state, 0));
    state = hurt(state, host, 25);
    const installed = effects.install(state, host, berserk(spRecovery, { maxBonus: 2, minHpRatio: 0.5, sample: "HOST" }), effectInitial);
    state = advance(installed.state, 9);
    assert.equal(resolveRecoverySpeed(state, host.get(state)), 2);
    state = effects.remove(state, installed.value);
    assert.equal(resolveRecoverySpeed(state, host.get(state)), 1);
    assert.throws(() => berserk(attackSpeed, { maxBonus: -1, minHpRatio: 0.5, sample: "HOST" }), RangeError);
    assert.throws(() => berserk(attackSpeed, { maxBonus: 10, minHpRatio: 1, sample: "HOST" }), RangeError);
});
