// Contract: [Andreana](../../../../../docs/content/operators/sniper/deadeye/andreana.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/sniper/deadeye/andreana/parameters.js";
import { create, createCard } from "../../../../../dist/content/operators/sniper/deadeye/andreana/unit.js";
import { createRosterEffects } from "../../../../../dist/content/operators/sniper/deadeye/andreana/talent.js";
import * as specter from "../../../../../dist/content/operators/guard/centurion/specter/unit.js";
import { resolve as resolveSpecter } from "../../../../../dist/content/operators/guard/centurion/specter/parameters.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as attributes from "../../../../../dist/core/unit/attribute.js";

const configuration = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10, module: null };

test("Abyssal Intuition applies to the deployed teammate without deploying Andreana", () => {
    const p = resolve({...configuration, module: {id: "uniequip_002_cuttle", level: 3}}, tables);
    const teammate = resolveSpecter({...configuration, skillIndex: 0}, tables);
    const initial = battle([], { initialEffects: createRosterEffects(p), initialCards: [
        {definition: specter.createCard(teammate), unitDefinition: specter.create(teammate)},
        {definition: createCard(p), unitDefinition: create(p)},
    ], deployment: {costCeiling: 99, dp: {initial: 99, min: 0, max: 99, recoveryInterval: null}, slot: {limit: null}} });
    const card = cards.all(initial).find(card => card.unitDefinition.id === "char_143_ghost");
    const deployed = cards.deploy(initial, {card: card.ref, tilePosition: [2, 1], direction: "RIGHT", quote: null, restrictions: []});
    assert.ok(deployed.value);
    near(resolveSpeed(deployed.value.get(deployed.state)), teammate.attributes.attackSpeed + p.speed);
});

test("Restricting Shots excludes injured targets, slows the eligible target, and restores ordinary selection", () => {
    const p = resolve(configuration, tables);
    const actor = placeOperator(battle(), create(p), [1, 1]);
    const wounded = target(actor.state, [2, 1]);
    const healthy = target(wounded.state, [3, 1], { vitality: vitality(10000, {defense: attribute(100)}), locomotion: {halfBodyWidth: 0, speed: attribute(1), steeringParameters: {steeringFactor: 1, maxSteeringForce: 1}} }, {locomotion: {mode: "WALK"}});
    const request = damage.createRequest({attackHit: null,source: null, target: wounded.ref, applyWay: "NONE", parameters: {type: "TRUE", attack: {power: 5100}}});
    let state = damage.applyDamage(request, damage.calculateDamage(healthy.state, request, null), null).state;
    const half = damage.createRequest({attackHit: null,source: null, target: healthy.ref, applyWay: "NONE", parameters: {type: "TRUE", attack: {power: 5000}}});
    state = damage.applyDamage(half, damage.calculateDamage(state, half, null), null).state;
    state = chargeAndRequest(state, actor.ref, 100);
    state = advanceTo(state, state.tick + 10);
    near(resolveAttack(state, actor.ref.get(state)), p.attributes.attack);
    assert.equal(actor.ref.get(state).skill.activation, null);
    state = advanceUntil(state, current => actor.ref.get(current).skill.activation !== null, 1);
    const active = skills.ref(actor.ref.get(state).skill.activation);
    state = advanceUntil(state, current => current.events.some(event => event.type === "DAMAGE"), 180);
    assert.equal(state.events.find(event => event.type === "DAMAGE").targetUnitId, healthy.ref.id);
    const unit = healthy.ref.get(state);
    near(attributes.resolve(unit.definition.locomotion.speed, unit.locomotion.speed, state, unit), p.skill.slowScale);
    state = skills.finish(state, active);
    state = advanceUntil(state, current => current.events.some(event => event.type === "DAMAGE"), 180);
    assert.equal(state.events.find(event => event.type === "DAMAGE").targetUnitId, wounded.ref.id);
});
