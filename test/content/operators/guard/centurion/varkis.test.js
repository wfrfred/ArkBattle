// Contract: [Varkis](../../../../../docs/content/operators/guard/centurion/varkis.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create } from "../../../../../dist/content/operators/guard/centurion/varkis/unit.js";
import { resolve } from "../../../../../dist/content/operators/guard/centurion/varkis/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { damage, parameters as damageParameters } from "../../../../helpers/vitality.js";
import * as healing from "../../../../../dist/core/battle/resource/hp/healing/index.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { isBarrier } from "../../../../../dist/core/effects/protection/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveMaxHp } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceTo, advanceUntil, near } from "../../../../helpers/scenario.js";
import { spawn } from "../../../../helpers/unit.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const base = { elite: 2, level: 70, potential: 1, skillIndex: 0, skillLevel: 10, trust: 100, module: null };
const moduleY = { id: "uniequip_002_varkis", level: 3 };

function setup(config = {}) {
    const parameters = resolve({ ...base, ...config }, tables);
    return {
        ...placeOperator(battle(), create(parameters), [2, 1]),
        parameters,
    };
}

function enemy(state, position, taunt = 0) {
    return target(state, position, {
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(taunt, -2, 2), restrictions: [] },
    });
}

function setHpRatio(state, target, ratio) {
    const unit = target.get(state);
    const max = resolveMaxHp(unit.definition.vitality, unit.vitality);
    return applyAdjustment(state, { source: null, killer: null, target, delta: max * ratio - unit.vitality.health.hp }, null).state;
}

function heal(state, target, power) {
    const request = { source: null, target, parameters: { power, multiplier: 1 } };
    return healing.applyHealing(request, healing.calculateHealing(state, request, null), null).state;
}

function damageTarget(state, source, target, amount) {
    return damage(state, { attackHit: null, source, target, applyWay: "MELEE", parameters: damageParameters(amount, "TRUE") });
}

function barrierAmount(state, host) {
    return forHost(state, host).find(isBarrier)?.state.amount;
}

function activate(state, host) {
    state = skill.modify(state, host, host.get(state).skill.definition.activation.cost, false).state;
    return step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host }]);
}

test("Varkis S1 strikes the hatred-priority target list three times", () => {
    const host = setup();
    const first = enemy(host.state, [3, 1], -1);
    const second = enemy(first.state, [3.1, 1]);
    const third = enemy(second.state, [3.2, 1], 1);
    const fourth = enemy(third.state, [3.3, 1], 2);

    let state = skill.modify(fourth.state, host.ref, 4, false).state;
    const hits = [];
    for (let i = 0; i < 60 && hits.length < 9; i++) {
        state = step(state, []);
        hits.push(...state.events.filter(event => event.type === "DAMAGE"));
    }
    assert.deepEqual(hits.map(event => event.targetUnitId), [
        fourth.ref.id, third.ref.id, second.ref.id,
        fourth.ref.id, third.ref.id, second.ref.id,
        fourth.ref.id, third.ref.id, second.ref.id,
    ]);
    for (const hit of hits) near(hit.amount, host.parameters.attributes.attack * 1.35 * 1.1);
    assert.equal(first.ref.get(state).vitality.health.hp, 10000);
});

test("Varkis's global Minos talent affects newly deployed allies, then disappears on retreat", () => {
    const host = setup({ module: moduleY, potential: 5 });
    const minos = spawn(host.state, {
        id: "minos", hooks: Hooks.empty(),
        side: { value: "ALLY" }, tags: { groups: ["minos"], filters: [] },
        vitality: vitality(1000),
    }, [0,0]);
    const target = enemy(minos.state, [5,1]);
    let state = setHpRatio(target.state, minos.ref, 0.4);
    state = setHpRatio(state, target.ref, 0.5);
    const above = damageTarget(state, minos.ref, target.ref, 100);
    near(above.value.application.hpLoss, 100);
    state = setHpRatio(above.state, minos.ref, 0.5);
    state = setHpRatio(state, target.ref, 0.5);
    const first = damageTarget(state, minos.ref, target.ref, 100);
    assert.ok(Math.abs(first.value.application.before.hp - first.value.application.after.hp - 118) < 1e-7);
    state = remove(first.state, host.ref, { reason: "RETREAT" });
    const after = damageTarget(state, minos.ref, target.ref, 100);
    assert.equal(after.value.application.before.hp - after.value.application.after.hp, 100);
});

test("Varkis S2 switches attack modes, heals before a group attack, and keeps a capped overflow shield", () => {
    const host = setup({ skillIndex: 1 });
    const first = enemy(host.state, [3,1]);
    const second = enemy(first.state, [3.1,1]);
    const max = host.parameters.attributes.maxHp;
    const attack = host.parameters.attributes.attack;
    let state = setHpRatio(second.state, host.ref, 0.5);
    state = advanceUntil(state, current => first.ref.get(current).vitality.health.hp < 10000, 35);
    near(first.ref.get(state).vitality.health.hp, 10000 - attack);
    near(second.ref.get(state).vitality.health.hp, 10000 - attack);
    near(host.ref.get(state).vitality.health.hp, max * 0.5);
    state = setHpRatio(state, first.ref, 0.55);
    state = setHpRatio(state, second.ref, 1);

    state = activate(state, host.ref);
    assert.ok(state.events.some(event => event.type === "ACTION_CANCELLED" && event.sourceUnitId === host.ref.id));
    state = advanceTo(state, state.tick + 9);
    assert.equal(host.ref.get(state).skill.activation, null);
    assert.equal(host.ref.get(state).skill.sp.value, host.parameters.skill.cost);
    near(first.ref.get(state).vitality.health.hp, 5500);
    near(second.ref.get(state).vitality.health.hp, 10000);
    state = advanceUntil(state, current => first.ref.get(current).vitality.health.hp < 5500, 35);
    assert.ok(Math.abs(host.ref.get(state).vitality.health.hp - max * 0.58) < 1e-7);
    assert.ok(Math.abs(first.ref.get(state).vitality.health.hp - (5500 - attack * 2 * 1.1)) < 1e-7);
    assert.ok(Math.abs(second.ref.get(state).vitality.health.hp - (10000 - attack * 2)) < 1e-7);
    assert.ok(Math.abs(barrierAmount(state, host.ref)) < 1e-8);
    state = heal(state, host.ref, max * 3);
    assert.equal(barrierAmount(state, host.ref), max);
    const absorbed = damageTarget(state, null, host.ref, 250);
    state = absorbed.state;
    assert.equal(absorbed.value.type, "CANCELLED");
    assert.equal(barrierAmount(state, host.ref), max - 250);
    state = skill.finish(state, skill.ref(host.ref.get(state).skill.activation));
    assert.ok(state.events.some(event => event.type === "ACTION_CANCELLED" && event.sourceUnitId === host.ref.id));
    state = heal(state, host.ref, 250);
    assert.equal(barrierAmount(state, host.ref), max - 250);

    const finishTick = state.tick;
    const secondHp = second.ref.get(state).vitality.health.hp;
    state = setHpRatio(state, host.ref, 0.5);
    state = advanceUntil(state, current => second.ref.get(current).vitality.health.hp < secondHp, 30);
    near(second.ref.get(state).vitality.health.hp, secondHp - attack);
    near(host.ref.get(state).vitality.health.hp, max * 0.5);
    state = advanceTo(state, finishTick + 30);
    assert.equal(barrierAmount(state, host.ref), max - 350);
    state = setHpRatio(state, host.ref, 1);

    const nextDecay = Math.ceil((state.tick + 6) / 30) * 30;
    state = advanceTo(state, nextDecay - 5);
    const beforeOpening = barrierAmount(state, host.ref);
    state = activate(state, host.ref);
    state = heal(state, host.ref, max);
    near(barrierAmount(state, host.ref), beforeOpening);
    state = advanceTo(state, nextDecay + 1);
    assert.equal(host.ref.get(state).skill.activation, null);
    near(barrierAmount(state, host.ref), beforeOpening - host.parameters.skill.decay);
});
