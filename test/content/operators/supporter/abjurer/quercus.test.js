import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { create } from "../../../../../dist/content/operators/supporter/abjurer/quercus/unit.js";
import { resolve } from "../../../../../dist/content/operators/supporter/abjurer/quercus/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { createRequest, calculateDamage, applyDamage } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { forHost, remove as removeEffect } from "../../../../../dist/core/effect/index.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { spawn } from "../../../../helpers/unit.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const tables = await loadTables();
const base = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_quercu", level: 3 };
function setup(config = {}) {
    const parameters = resolve({ ...base, ...config }, tables);
    return { ...spawn(battle(), create(parameters), [2,1], { occupancy: { tile: [2,1], direction: "RIGHT" }, facing: { direction: "RIGHT" } }), parameters };
}
function friend(state, position, { maxHp = 1000, taunt = 0, category = "DEFAULT", layer = "GROUND" } = {}) {
    return spawn(state, {
        id: "ally", hooks: Hooks.empty(),
        classification: { type: "OPERATOR", side: "ALLY", profession: "GUARD", subProfession: "FIGHTER", groupTags: [], extraProfessions: [] },
        targetable: { category, hatred: "CREATION_ORDER", taunt: attribute(taunt, -2, 2), restrictions: [] },
        ...(layer === null ? {} : { layer: { type: layer } }),
        hitbox: { shape: { type: "CIRCLE", offset: [0,0], radius: 0.1 } },
        vitality: vitality(maxHp),
        skill: { definition: {
            id: "test", sp: { initial: 0, capacity: 10, recovery: { type: "ACTION", amount: 1 }, recoverySpeed: attribute(0), recoveryMultiplier: attribute(1) },
            initialize: (state) => ({ state, value: {} }), activation: null,
        } },
    }, position);
}
function hurt(state, target, power, type = "TRUE") {
    const request = createRequest({ source: null, target, applyWay: "MELEE", parameters: { type, attack: { power } } });
    return applyDamage(request, calculateDamage(state, request, null), null).state;
}
function until(state, predicate) {
    for(let i = 0; i < 100; i++) {
        state = step(state, []);
        if (predicate(state)) return state;
    }
    assert.fail("no combat effect");
}
function sheltered(state, ref) {
    return forHost(state, ref).some(e => e.definition.id === "protection/shelter" && e.lifecycle === "ACTIVE");
}

test("Quercus X module and potential resolve healing multiplier and HP threshold", () => {
    const p = resolve({ ...base, potential: 5, module: moduleX }, tables);
    assert.equal(p.healScale, 1);
    assert.deepEqual(p.shelter, { threshold: 0.6, ratio: 0.18 });
    assert.throws(() => resolve({ ...base, elite: 1, level: 70, module: moduleX }, tables));
});
test("Quercus refreshes shelter at HP >= threshold, withdraws it below threshold and on retreat", () => {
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
    const another = friend(state, [2,2]);
    state = step(another.state, []);
    assert.equal(sheltered(state, another.ref), true);
    state = remove(state, host.ref, { reason: "RETREAT" });
    assert.equal(sheltered(state, another.ref), false);
});
test("Quercus retains existing shelter instances and restores a missing child when the targets change", () => {
    const host = setup({ module: moduleX });
    const kept = friend(host.state, [3,1]);
    const removed = friend(kept.state, [3,2]);
    const missing = friend(removed.state, [2,2]);
    const shelter = (state, target) => forHost(state, target)
        .find(e => e.definition.id === "protection/shelter" && e.lifecycle === "ACTIVE");
    let state = step(missing.state, []);
    assert.ok([kept, removed, missing].every(ally => sheltered(state, ally.ref)));
    const keptChild = shelter(state, kept.ref).ref;
    const missingChild = shelter(state, missing.ref).ref;

    state = hurt(state, removed.ref, 500);
    state = removeEffect(state, missingChild);
    const added = friend(state, [2,0]);
    state = step(added.state, []);
    assert.equal(sheltered(state, removed.ref), false);
    assert.equal(shelter(state, kept.ref).ref, keptChild);
    const repaired = shelter(state, missing.ref);
    const incoming = shelter(state, added.ref);
    assert.notEqual(repaired.ref, missingChild);
    assert.ok(repaired.id < incoming.id);
});
test("Quercus's S1 and S2 healing releases stretch beyond the ordinary attack cap", () => {
    for (const [skillIndex, release] of [[0, 13], [1, 25]]) {
        const host = setup({ skillIndex });
        const ally = friend(host.state, [3, 1]);
        let state = hurt(ally.state, ally.ref, 900);
        state = update(state, host.ref, actions.setIntervalContribution({
            id: "long-period", group: null, value: [modifier({ multiplier: 3 })],
        }));
        state = modify(state, host.ref, 100, false).state;
        state = step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
        const attack = [...host.ref.get(state).action.actions.values()].find(action => action.execution !== null);
        const startedAt = attack.execution.startedAtTick;
        const period = actions.resolveAttackPeriod(host.ref.get(state));
        assert.ok(period > 50);
        state = until(state, current => current.events.some(event => event.type === "ACTION_RELEASED"));
        assert.equal(state.events.find(event => event.type === "ACTION_RELEASED").tick - startedAt,
            Math.ceil(period * release / 50));
    }
});

test("Quercus S1 heals by trait multiplier and supports manual STOP", () => {
    const host = setup();
    const ally = friend(host.state, [3,1]);
    let state = hurt(ally.state, ally.ref, 900);
    state = modify(state, host.ref, 40, false).state;
    state = step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    state = until(state, s => s.events.some(e => e.type === "HEAL"));
    const result = state.events.find(e => e.type === "HEAL");
    assert.equal(result.targetUnitId, ally.ref.id);
    assert.ok(Math.abs(result.amount - host.parameters.attributes.attack * 1.4 * 0.75) < 1e-6);
    state = step(state, [{ type: "SKILL", operation: "STOP", ref: host.ref }]);
    assert.equal(host.ref.get(state).skill.activation, null);
});
test("Quercus S2 heals and grants external SP on each successful treatment", () => {
    const host = setup({ skillIndex: 1, module: moduleX });
    const ally = friend(host.state, [3,1]);
    let state = hurt(ally.state, ally.ref, 900);
    state = modify(state, host.ref, 25, false).state;
    state = step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    state = until(state, s => s.events.some(e => e.type === "HEAL"));
    assert.equal(ally.ref.get(state).skill.sp.value, 1);
    assert.equal(ally.ref.get(state).vitality.health.hp, 100 + host.parameters.attributes.attack);
});

test("Quercus restore selects eligible allies by HP ratio before ordinary hatred", () => {
    const host = setup();
    const low = friend(host.state, [3, 1], { maxHp: 500, layer: "AIR" });
    const taunted = friend(low.state, [3, 1], { taunt: 1 });
    const device = friend(taunted.state, [3, 1], { category: "DEVICE", taunt: 2 });
    const layerless = friend(device.state, [3, 1], { layer: null, taunt: 2 });
    const distant = friend(layerless.state, [6, 1], { taunt: 2 });
    const healthy = friend(distant.state, [3, 1], { taunt: 2 });

    let state = healthy.state;
    for (const [target, power] of [[low, 200], [taunted, 300], [device, 900], [layerless, 900], [distant, 900]]) {
        state = hurt(state, target.ref, power);
    }

    function selected(current) {
        current = modify(current, host.ref, 40, false).state;
        current = step(current, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
        return host.ref.get(current).action.actions.get("normal-heal").execution.state.round.targets;
    }

    assert.deepEqual(selected(state), [low.ref]);
    assert.deepEqual(selected(hurt(state, taunted.ref, 100)), [taunted.ref]);
});
