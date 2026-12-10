// Contract: [Jieyun](../../../../../docs/content/operators/sniper/artilleryman/jieyun.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/sniper/artilleryman/jieyun/parameters.js";
import { create, createCard } from "../../../../../dist/content/operators/sniper/artilleryman/jieyun/unit.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolve as resolveAttribute } from "../../../../../dist/core/unit/attribute.js";
import { attribute } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { advanceTo, advanceUntil, chargeAndActivate, near, placeOperator, target } from "../../../../helpers/scenario.js";

const profile = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };

test("Jieyun's first deployment alone receives the cost discount and persistent ATK bonus", () => {
    const parameters = resolve(profile, tables);
    let state = battle([], {
        initialCards: [{ definition: createCard(parameters), unitDefinition: create(parameters) }],
        deployment: { costCeiling: 99, dp: { initial: 99, min: 0, max: 99, recoveryInterval: null }, slot: { limit: 1 } },
    });
    const card = cards.ref(cards.all(state).find(entry => entry.unitDefinition.id === "char_4078_bdhkgt"));
    const request = { card, tilePosition: [2, 1], direction: "RIGHT", quote: null, restrictions: [] };

    const first = cards.deploy(state, request);
    state = first.state;
    assert.ok(first.value);
    assert.equal(first.value.get(state).deployable.cost, parameters.attributes.cost + parameters.talent.costAdjustment);
    near(resolveAttack(state, first.value.get(state)), parameters.attributes.attack * (1 + parameters.talent.attack));

    state = retreat(state, first.value);
    state = advanceTo(state, state.tick + card.get(state).supply.cooldown);
    const second = cards.deploy(state, request);
    assert.ok(second.value);
    assert.equal(second.value.get(second.state).deployable.cost, Math.floor(parameters.attributes.cost * 1.5));
    near(resolveAttack(second.state, second.value.get(second.state)), parameters.attributes.attack);
});

function wheel(state) {
    return projectiles.all(state).find(shot => shot.definition.id === "projectile_chr_bdhkgt_s2");
}

function movingTarget(state, position) {
    return target(state, position, {
        locomotion: { speed: attribute(1), halfBodyWidth: 0.1, steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 } },
    }, { locomotion: { mode: "WALK" } });
}

function hitIds(state) {
    return state.events.filter(event => event.type === "DAMAGE").map(event => event.targetUnitId);
}

test("S1 selects its enhanced attack and an early Stop hits only the locked target", () => {
    const parameters = resolve(profile, tables);
    const host = placeOperator(battle(), create(parameters), [2, 1]);
    const main = target(host.state, [5, 1], {
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(2, -2, 2), restrictions: [] },
    });
    const nearby = target(main.state, [5.7, 1]);
    const active = chargeAndActivate(nearby.state, host.ref, parameters.skill.cost).state;
    const shell = state => projectiles.all(state).find(shot => shot.definition.id === "projectile_chr_bdhkgt_s1");
    const launched = advanceUntil(active, state => shell(state) !== undefined, 60);
    assert.equal(shell(launched).state.target, main.ref);

    const stopped = projectiles.remove(launched, shell(launched).ref, "EXPLICIT");
    assert.deepEqual(hitIds(stopped), [main.ref.id]);
});

test("S2 hits along flight and on the enlarged stationary field with independent target clocks, then releases its occupied cast", () => {
    const parameters = resolve({ ...profile, skillIndex: 1 }, tables);
    const host = placeOperator(battle(), create(parameters), [2, 1]);
    let state = chargeAndActivate(host.state, host.ref, parameters.skill.cost).state;
    assert.notEqual(host.ref.get(state).skill.activation, null);
    const first = movingTarget(state, [4, 1]);

    state = advanceUntil(first.state, current => hitIds(current).includes(first.ref.id), 60);
    const hitAt = state.tick;
    assert.ok(wheel(state).position[0] < 5);
    const victim = first.ref.get(state);
    near(resolveAttribute(victim.definition.locomotion.speed, victim.locomotion.speed, state, victim), 1 + parameters.skill.moveSpeed);

    state = advanceUntil(state, current => wheel(current)?.position[0] === 5, 20);
    const arrivedAt = state.tick;
    state = advanceTo(state, hitAt + 20);
    const later = movingTarget(state, [5, 2.25]);
    state = advanceUntil(later.state, current => hitIds(current).includes(later.ref.id), 5);
    const laterAt = state.tick;
    assert.deepEqual(hitIds(state), [later.ref.id]);

    state = advanceTo(state, hitAt + parameters.skill.intervalTicks);
    assert.deepEqual(hitIds(state), [first.ref.id]);
    state = advanceTo(state, laterAt + parameters.skill.intervalTicks);
    assert.deepEqual(hitIds(state), [later.ref.id]);

    const expiry = arrivedAt + parameters.skill.lingerTicks;
    state = advanceTo(state, expiry);
    assert.equal(wheel(state), undefined);
    assert.notEqual(host.ref.get(state).skill.activation, null);
    assert.equal(skills.modify(state, host.ref, 1, false).value.type, "REJECTED");
    state = advanceTo(state, expiry + 27);
    assert.equal(host.ref.get(state).skill.activation, null);
});
