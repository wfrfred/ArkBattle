// Contract: [Quercus](../../../../../../../docs/content/operators/supporter/abjurer/quercus.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create } from "../../../../../dist/content/operators/supporter/abjurer/quercus/unit.js";
import { resolve } from "../../../../../dist/content/operators/supporter/abjurer/quercus/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as healing from "../../../../../dist/core/battle/resource/hp/healing/index.js";
import * as increase from "../../../../../dist/core/battle/resource/hp/increase.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { forHost, install } from "../../../../../dist/core/effect/index.js";
import { allyUntargetable } from "../../../../../dist/core/effects/visibility.js";
import { increaseHp } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { spawn } from "../../../../helpers/unit.js";
import { placeOperator, advanceUntil } from "../../../../helpers/scenario.js";
import { damage, parameters as damageParameters } from "../../../../helpers/vitality.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const base = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_quercu", level: 3 };
function setup(config = {}) {
    const parameters = resolve({ ...base, ...config }, tables);
    return { ...placeOperator(battle(), create(parameters), [2,1]), parameters };
}
function friend(state, position, hooks = Hooks.empty()) {
    return spawn(state, {
        id: "ally", hooks,
        side: { value: "ALLY" }, profession: { base: "GUARD", sub: "FIGHTER", extra: [] }, tags: { groups: [], filters: [] },
        targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] },
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0,0], radius: 0.1 } },
        vitality: vitality(1000),
        skill: { definition: {
            id: "test", sp: { initial: 0, capacity: 10, recovery: { type: "ACTION", amount: 1 }, recoverySpeed: attribute(0), recoveryMultiplier: attribute(1) },
            initialize: (state) => ({ state, value: {} }), activation: null,
        } },
    }, position);
}
function hurt(state, target, power, type = "TRUE") {
    return damage(state, { attackHit: null, source: null, target, applyWay: "MELEE", parameters: damageParameters(power, type) }).state;
}
function sheltered(state, ref) {
    return forHost(state, ref).some(e => e.definition.id === "protection/shelter" && e.lifecycle === "ACTIVE");
}

test("Quercus contact retains its HP controller below threshold and withdraws shelter on retreat", () => {
    const host = setup({ potential: 5, module: moduleX });
    const ally = friend(host.state, [3,1]);
    const distant = friend(ally.state, [6,1]);
    let state = hurt(distant.state, ally.ref, 400);
    state = step(state, []);
    assert.equal(sheltered(state, ally.ref), true);
    assert.equal(sheltered(state, distant.ref), false);
    state = hurt(state, ally.ref, 100, "PHYSICAL");
    assert.equal(ally.ref.get(state).vitality.health.hp, 518);
    state = step(state, []);
    assert.equal(sheltered(state, ally.ref), false);
    state = install(state, ally.ref, allyUntargetable, {
        source: null, scopes: [], enabled: true, resistable: false, durable: false, expiration: { type: "INFINITE" },
    }).state;
    state = increaseHp(state, ally.ref, 82).state;
    state = step(state, []);
    assert.equal(sheltered(state, ally.ref), true);
    state = remove(state, host.ref, { reason: "RETREAT" });
    assert.equal(sheltered(state, ally.ref), false);
});

function launchS2(hooks) {
    const host = setup({ skillIndex: 1, module: moduleX });
    const ally = friend(host.state, [3,1], hooks);
    let state = hurt(ally.state, ally.ref, 900);
    state = modify(state, host.ref, 25, false).state;
    state = step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    state = advanceUntil(state, s => projectiles.all(s).some(p => p.definition.id === "projectile_chr_quercu_s2"), 100);
    return { state, host, ally: ally.ref };
}

test("Quercus S2 heals and grants external SP on impact", () => {
    const { state: launched, host, ally } = launchS2();
    assert.equal(ally.get(launched).skill.sp.value, 0);
    const state = advanceUntil(launched, s => s.events.some(e => e.type === "HEAL"), 30);
    assert.equal(ally.get(state).skill.sp.value, 1);
    assert.equal(ally.get(state).vitality.health.hp, 100 + host.parameters.attributes.attack);
});

test("Quercus S2 grants SP for zero-amount APPLIED even after retreat, but not for CANCELLED", () => {
    for (const cancel of [false, true]) {
        const outcomes = [];
        let hooks = Hooks.empty().set(healing.completed, {
            id: "observe", priority: 0,
            invoke: (state, { outcome }) => {
                outcomes.push(outcome.type);
                return { state, value: undefined };
            },
        });
        if (cancel) {
            hooks = hooks.set(healing.beforeReceive, {
                id: "cancel", priority: 0,
                invoke: (state, context, pending) => ({
                    state, value: increase.cancel(pending, "UNSPECIFIED", context.forbidden),
                }),
            });
        }
        const { state: launched, host, ally } = launchS2(hooks);
        let state = launched;
        if (!cancel) {
            state = increaseHp(state, ally, 900).state;
            state = remove(state, host.ref, { reason: "RETREAT" });
        }
        state = advanceUntil(state, () => outcomes.length > 0, 30);
        assert.equal(state.events.find(e => e.type === "HEAL").amount, 0);
        assert.deepEqual(outcomes, [cancel ? "CANCELLED" : "APPLIED"]);
        assert.equal(ally.get(state).skill.sp.value, cancel ? 0 : 1);
    }
});
