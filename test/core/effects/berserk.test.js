// Contract: [Effect](../../../docs/architecture/effect.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { Hooks } from "../../../dist/core/hook.js";
import * as effects from "../../../dist/core/effect/index.js";
import { berserk, attack, defense, attackSpeed, resistance, spRecovery } from "../../../dist/core/effects/berserk.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import { resolveSpeed } from "../../../dist/core/unit/capability/action/index.js";
import { increaseHp, resolveDefense, resolveResistance, setContribution } from "../../../dist/core/unit/capability/vitality/index.js";
import { resolveAttack, setAttackContribution } from "../../../dist/core/unit/capability/offense/index.js";
import { resolveRecoverySpeed } from "../../../dist/core/unit/capability/skill/index.js";
import { ref, remove, update } from "../../../dist/core/unit/index.js";
import { step } from "../../../dist/core/battle/index.js";
import { battle, get } from "../../helpers/battle.js";
import { attribute, vitality } from "../../helpers/attribute.js";
import { effectInitial } from "../../helpers/effect.js";
import { actionCapability } from "../../helpers/actions.js";
import { damage, parameters } from "../../helpers/vitality.js";
import { definition as skillDefinition } from "../../helpers/skill.js";

const actor = (x) => ({
    definition: { id: "actor", hooks: Hooks.empty(), vitality: vitality(100), action: actionCapability() },
    hooks: Hooks.empty(), position: [x, 1], initial: {},
});
const hurt = (state, target, amount) => damage(state, { attackHit: null, source: null, target, parameters: parameters(amount, "TRUE") }).state;

test("berserk refreshes actual HP on enable and every Effect Tick without unchanged writes", () => {
    let state = battle([actor(1)]);
    const host = ref(get(state, 0));
    state = hurt(state, host, 20);
    const installed = effects.install(state, host, berserk(attackSpeed, { maxBonus: 100, minHpRatio: 0.5, sample: "HOST" }), effectInitial);
    state = installed.state;
    assert.equal(resolveSpeed(host.get(state)), 140);
    assert.equal(effects.advance(state), state);
    state = hurt(state, host, 10);
    assert.equal(resolveSpeed(host.get(state)), 140);
    state = step(state, []);
    assert.equal(resolveSpeed(host.get(state)), 160);
    state = hurt(state, host, 30);
    state = step(state, []);
    assert.equal(resolveSpeed(host.get(state)), 200);
    state = increaseHp(state, host, 60).state;
    state = step(state, []);
    assert.equal(resolveSpeed(host.get(state)), 100);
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
    state = other.state;
    assert.equal(resolveSpeed(host.get(state)), 100);
    assert.equal(second.value.get(state).lifecycle, "INACTIVE");
    assert.equal(resolveResistance(state, host.get(state)), 40);
    state = effects.remove(state, first.value);
    assert.equal(resolveSpeed(host.get(state)), 180);
    state = effects.setEnabled(state, second.value, false);
    assert.equal(resolveSpeed(host.get(state)), 100);
    state = increaseHp(state, source, 20).state;
    state = step(state, []);
    assert.equal(resolveSpeed(host.get(state)), 100);
    state = effects.setEnabled(state, second.value, true);
    assert.equal(resolveSpeed(host.get(state)), 140);
    state = remove(state, source, { reason: "SCRIPT" });
    assert.equal(other.value.get(state), undefined);
    assert.equal(resolveResistance(state, host.get(state)), 0);
    state = step(state, []);
    assert.equal(resolveSpeed(host.get(state)), 100);
});

test("SP recovery berserk refreshes the addition to natural recovery speed", () => {
    const initial = actor(1);
    const definition = skillDefinition();
    const skill = { ...definition, sp: { ...definition.sp, initial: 0, capacity: 10 } };
    let state = battle([{ ...initial, definition: { ...initial.definition, skill: { definition: skill } } }]);
    const host = ref(get(state, 0));
    state = hurt(state, host, 25);
    const installed = effects.install(state, host, berserk(spRecovery, { maxBonus: 2, minHpRatio: 0.5, sample: "HOST" }), effectInitial);
    state = installed.state;
    assert.equal(resolveRecoverySpeed(state, host.get(state)), 2);
    const advanceTo = tick => {
        while (state.tick < tick) state = step(state, []);
        return host.get(state).skill.sp.value;
    };
    assert.equal(advanceTo(14), 0);
    assert.equal(advanceTo(15), 1);
    state = hurt(state, host, 25);
    assert.equal(advanceTo(24), 1);
    assert.equal(advanceTo(25), 2);
    state = effects.remove(state, installed.value);
    assert.equal(advanceTo(54), 2);
    assert.equal(advanceTo(55), 3);
    assert.throws(() => berserk(attackSpeed, { maxBonus: -1, minHpRatio: 0.5, sample: "HOST" }), RangeError);
    assert.throws(() => berserk(attackSpeed, { maxBonus: 10, minHpRatio: 1, sample: "HOST" }), RangeError);
});

test("attack and defense berserk independently contribute HP-ratio-based multipliers", () => {
    const initial = actor(1);
    let state = battle([{ ...initial, definition: {
        ...initial.definition, offense: { attack: attribute(100) },
        vitality: vitality(100, { defense: attribute(200) }),
    } }]);
    const host = ref(get(state, 0));
    const ordinary = { id: "ordinary", group: null, value: [modifier({ multiplier: 0.5 })] };
    state = update(state, host, setAttackContribution(ordinary));
    state = update(state, host, setContribution("defense", ordinary));
    state = hurt(state, host, 25);
    const params = { maxBonus: 0.5, minHpRatio: 0.5, sample: "HOST" };
    const atk = effects.install(state, host, berserk(attack, params), effectInitial);
    const def = effects.install(atk.state, host, berserk(defense, params), effectInitial);
    state = def.state;
    const values = () => [resolveAttack(state, host.get(state)), resolveDefense(state, host.get(state))];
    assert.deepEqual(values(), [175, 350]);
    state = hurt(state, host, 25);
    state = step(state, []);
    assert.deepEqual(values(), [200, 400]);
    state = effects.remove(state, atk.value);
    assert.deepEqual(values(), [150, 400]);
    state = effects.remove(state, def.value);
    assert.deepEqual(values(), [150, 300]);
});
