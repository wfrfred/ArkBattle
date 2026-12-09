// Contract: [Harold](../../../../../docs/content/operators/medic/wandering-medic/harold.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { elemental, vitality } from "../../../../helpers/attribute.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/medic/wandering-medic/harold/parameters.js";
import { create } from "../../../../../dist/content/operators/medic/wandering-medic/harold/unit.js";
import { allyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as units from "../../../../../dist/core/unit/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { step } from "../../../../../dist/core/battle/index.js";

const base = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10, module: {id: "uniequip_002_harold", level: 3} };
const parameters = resolve(base, tables);

function ally(state, position) {
    return target(state, position, { side: {value: "ALLY"}, elemental: elemental(allyBursts), vitality: vitality(10000) });
}

function injure(state, receiver, power) {
    const request = {source: null, target: receiver, attackType: "NONE", applyWay: "NONE", nature: "DAMAGE", parameters: {type: "BURN", power}};
    return ep.applyDamage(request, ep.calculateDamage(state, request, null), null).state;
}

const remaining = (state, receiver) => receiver.get(state).elemental.ep.BURN;

test("Harold protects only allies in range whose EP injury already exceeds half", () => {
    const medic = placeOperator(battle(), create(parameters), [1, 1]);
    const inside = ally(medic.state, [2, 1]);
    const outside = ally(inside.state, [7, 1]);
    let state = step(outside.state, []);
    state = injure(injure(state, inside.ref, 500), outside.ref, 501);
    state = injure(state, inside.ref, 1);
    assert.equal(remaining(state, inside.ref), 499);
    state = injure(injure(state, inside.ref, 100), outside.ref, 100);
    near(remaining(state, inside.ref), 499 - 100 * (1 - parameters.resistance));
    assert.equal(remaining(state, outside.ref), 399);
    state = units.remove(state, medic.ref, {reason: "RETREAT"});
    const before = remaining(state, inside.ref);
    state = injure(state, inside.ref, 100);
    near(remaining(state, inside.ref), before - 100);
});

test("Critical Care prioritizes EP injury over HP and multiplies only severe EP healing", () => {
    const medic = placeOperator(battle(), create(parameters), [1, 1]);
    const wound = ally(medic.state, [2, 1]);
    const severe = ally(wound.state, [3, 1]);
    const request = damage.createRequest({ attackHit: null, source: null, target: wound.ref, applyWay: "NONE", parameters: {type: "TRUE", attack: {power: 8000}} });
    let state = damage.applyDamage(request, damage.calculateDamage(severe.state, request, null), null).state;
    state = injure(injure(state, wound.ref, 400), severe.ref, 800);
    state = chargeAndRequest(state, medic.ref, 100);
    const started = state.tick;
    state = advanceTo(state, started + 10);
    near(resolveSpeed(medic.ref.get(state)), parameters.attributes.attackSpeed);
    assert.equal(medic.ref.get(state).skill.activation, null);
    assert.equal(medic.ref.get(state).skill.sp.value, parameters.skill.cost);
    state = advanceTo(state, started + 11);
    near(resolveSpeed(medic.ref.get(state)), parameters.attributes.attackSpeed + parameters.skill.speed);
    const active = medic.ref.get(state).skill.activation;
    assert.equal(active.startedAtTick, started + 10);
    assert.equal(active.duration.endsAtTick - active.startedAtTick, parameters.skill.durationTicks);
    const healed = current => current.events.find(event => event.type === "ELEMENTAL_INJURY_HEALED");
    state = advanceUntil(state, current => healed(current) !== undefined, 180);
    assert.equal(healed(state).targetUnitId, severe.ref.id);
    near(healed(state).amount, parameters.attributes.attack * parameters.ratio * parameters.skill.epScale);
    state = advanceUntil(state, current => healed(current) !== undefined && healed(current).targetUnitId === wound.ref.id, 180);
    near(healed(state).amount, parameters.attributes.attack * parameters.ratio);
    near(state.events.find(event => event.type === "HEAL").amount, parameters.attributes.attack);
});
