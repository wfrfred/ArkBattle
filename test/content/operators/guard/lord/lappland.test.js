// Contract: [Lappland](../../../../../docs/content/operators/guard/lord/lappland.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/lord/lappland/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/lord/lappland/unit.js";
import { createRequest, calculateDamage, applyDamage } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { isSilenced, silenceImmunity } from "../../../../../dist/core/effects/abnormal/index.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil, near } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const base = { elite: 2, level: 80, potential: 1, skillIndex: 0, skillLevel: 10, trust: 100, module: null };

function setup(config = {}) {
    const parameters = resolve({ ...base, ...config }, tables);
    return {
        ...placeOperator(battle(), create(parameters), [2, 1]),
        parameters,
    };
}

function enemy(state, position) {
    return target(state, position, {
        vitality: vitality(100000, { defense: attribute(100), resistance: attribute(20) }),
    });
}

function damage(state) {
    return state.events.filter(event => event.type === "DAMAGE");
}

function hit(state) {
    return advanceUntil(state, current => damage(current).length > 0, 100);
}

function activate(state, host) {
    const s = host.get(state).skill;
    return step(skill.modify(state, host, s.definition.activation.cost, false).state, []);
}

function hp(state, host) {
    return host.get(state).vitality.health.hp;
}

function receive(state, target, type) {
    const request = createRequest({
        attackHit: null, source: null, target, applyWay: "NONE", parameters: { type, attack: { power: 2000 } },
    });
    return applyDamage(request, calculateDamage(state, request, null), null);
}

test("Lappland's talent silences a target on hit", () => {
    const host = setup();
    const victim = enemy(host.state, [4, 1]);
    assert.equal(isSilenced(victim.state, victim.ref), false);
    const state = hit(victim.state);
    assert.equal(isSilenced(state, victim.ref), true);
});

test("S1 permanently increases attack and dodges only physical damage", () => {
    const host = setup();
    const state = activate(host.state, host.ref);
    assert.equal(host.ref.get(state).skill.activation.duration.type, "INFINITE");
    near(resolveAttack(state, host.ref.get(state)), host.parameters.attributes.attack * 1.7);
    assert.equal(receive(state, host.ref, "PHYSICAL").value.received.reason, "MISS");
    assert.equal(receive(state, host.ref, "ARTS").value.type, "APPLIED");
});

test("S2 hits two distinct targets with full-power ranged Arts damage", () => {
    const host = setup({ skillIndex: 1 });
    const first = enemy(host.state, [3, 1]);
    const second = enemy(first.state, [2, 0]);
    const third = enemy(second.state, [2, 2]);
    const state = hit(activate(third.state, host.ref));
    const struck = [first, second, third].filter(target => hp(state, target.ref) < 100000);
    assert.equal(struck.length, 2);
    assert.deepEqual(damage(state).map(event => event.damageType), ["ARTS", "ARTS"]);
    for (const victim of struck) {
        near(100000 - hp(state, victim.ref), host.parameters.attributes.attack * 2.2 * 0.8);
    }
});

test("LOR-X upgraded talent applies fragile even to a silence-immune target", () => {
    const host = setup({ module: { id: "uniequip_002_whitew", level: 3 } });
    const victim = enemy(host.state, [4, 1]);
    let state = install(victim.state, victim.ref, silenceImmunity, {
        source: null, scopes: [], resistable: false, durable: false, expiration: { type: "INFINITE" }, enabled: true,
    }).state;
    state = hit(state);
    assert.equal(isSilenced(state, victim.ref), false);
    near(damage(state).find(event => event.damageType === "PHYSICAL").amount, (host.parameters.attributes.attack * 0.8 - 100) * 1.08);
});
