// Contract: [Chestnut](../../../../../docs/content/operators/medic/wandering-medic/chestnut.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/medic/wandering-medic/chestnut/parameters.js";
import { create } from "../../../../../dist/content/operators/medic/wandering-medic/chestnut/unit.js";
import { get as tileAt } from "../../../../../dist/core/battlefield/map/map.js";
import { update as changeTile } from "../../../../../dist/core/battlefield/tile.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { disarm } from "../../../../../dist/core/effects/abnormal/index.js";
import { allyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { elemental, attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { placeOperator, target, advanceUntil, near } from "../../../../helpers/scenario.js";
import { battle } from "../../../../helpers/battle.js";

const base = {elite: 2, level: 70, potential: 5, skillLevel: 10, module: {id: "uniequip_002_chnut", level: 3}, trust: 100, skillIndex: 0};
const attack = 389 + 35 + 15 + 30;
const groundScale = 1.3;
const ratio = 0.6;

function setup(skillIndex, highMaxEp = 5000) {
    const actor = placeOperator(battle(), create(resolve({...base, skillIndex}, tables)), [0, 1]);
    const ally = {
        side: { value: "ALLY" }, vitality: vitality(10000),
        occupancy: { slot: "OCCUPANT" },
        elemental: { ...elemental(allyBursts), maxEp: attribute(5000, 1) },
    };
    const ground = target(actor.state, [1, 1], ally, { occupancy: { tile: [1, 1], direction: null } });
    const tile = [2,1];
    const field = ground.state.battlefield;
    const high = target({...ground.state, battlefield: changeTile(field, tile, {...tileAt(field.map, tile).state, elevation: "HIGHLAND"})},
        tile, {...ally, elemental: {...ally.elemental, maxEp: attribute(highMaxEp, 1)}}, {occupancy: {tile, direction: null}});
    const side = target(high.state, [1, 2], ally, { occupancy: { tile: [1, 2], direction: null } });
    return {state: side.state, medic: actor.ref, ground: ground.ref, high: high.ref, side: side.ref};
}

function injure(state, target, power) {
    const request = {source: null, target, parameters: {type: "BURN", power}, nature: "DAMAGE", applyWay: "NONE", attackType: "NONE"};
    return ep.applyDamage(request, ep.calculateDamage(state, request, null), null).state;
}
function wound(state, target, power) {
    return damage(state, {attackHit: null,source: null, target, parameters: parameters(power, "TRUE")}).state;
}
function cast(state, medic) {
    const result = skills.activate(state, skills.ref(medic.get(state).skill), null);
    assert.ok(result.value);
    return result.state;
}
function nextHeal(state, target) {
    const healing = current => current.events.filter(e => e.type === "HEAL" || e.type === "ELEMENTAL_INJURY_HEALED");
    state = advanceUntil(state, current => healing(current).length > 0, 150);
    const hits = healing(state);
    assert.deepEqual(hits.map(e => [e.targetUnitId, e.type]), [[target.id, "HEAL"], [target.id, "ELEMENTAL_INJURY_HEALED"]]);
    return { state, hp: hits[0].amount, ep: hits[1].amount };
}

test("Chestnut S1 spends one charge per cast and prefers elemental injury even at full HP", () => {
    const {state: initial, medic, ground, high} = setup(0);
    let state = wound(initial, high, 4000);
    state = injure(state, ground, 1500);
    state = injure(state, high, 1000);
    state = skills.modify(state, medic, 20, false).state;
    state = effects.install(state, medic, disarm, {
        source: null, scopes: [], resistable: false, durable: false, expiration: {type: "INFINITE"}, enabled: true,
    }).state;
    state = cast(state, medic);
    assert.equal(medic.get(state).skill.sp.value, 10);
    const first = nextHeal(state, ground);
    near(first.hp, 0);
    near(first.ep, attack * ratio * 3 * groundScale);
    state = first.state;
    state = advanceUntil(state, current => medic.get(current).skill.activation === null, 150);
    state = cast(state, medic);
    assert.equal(medic.get(state).skill.sp.value, 0);
    const second = nextHeal(state, high);
    near(second.hp, attack);
    near(second.ep, attack * ratio * 3);
});

test("Chestnut S2 narrows her range and boosts both kinds of healing only on consecutive shots at the same ally", () => {
    const {state: initial, medic, ground, high, side} = setup(1);
    const config = resolve({...base, skillIndex: 1}, tables);
    assert.deepEqual(medic.get(initial).range.tiles, config.range);
    let state = wound(initial, side, 9500);
    state = wound(state, ground, 4500);
    state = wound(state, high, 3000);
    state = injure(state, ground, 2000);
    state = injure(state, high, 2000);
    state = skills.modify(state, medic, 70, false).state;
    state = cast(state, medic);
    assert.deepEqual(medic.get(state).range.tiles, config.skill.range);
    assert.equal(resolveSpeed(medic.get(state)), 230);
    const first = nextHeal(state, ground);
    near(first.hp, attack);
    near(first.ep, attack * ratio * groundScale);
    const second = nextHeal(first.state, ground);
    near(second.hp, attack * 1.5);
    near(second.ep, attack * 1.5 * ratio * groundScale);
    state = wound(second.state, high, 4500);
    const third = nextHeal(state, high);
    near(third.hp, attack);
    near(third.ep, attack * ratio);
    state = skills.finish(third.state, skills.ref(medic.get(third.state).skill.activation));
    assert.deepEqual(medic.get(state).range.tiles, config.range);
    assert.equal(resolveSpeed(medic.get(state)), 100);
    const ordinary = nextHeal(state, side);
    near(ordinary.hp, attack);
});

test("Chestnut's ground talent increases only EP healing", () => {
    const {state: initial, medic, ground, high} = setup(1);
    let state = wound(wound(initial, ground, 2000), high, 1000);
    state = injure(injure(state, ground, 2000), high, 2000);
    const low = nextHeal(state, ground);
    near(low.hp, attack);
    near(low.ep, attack * ratio * groundScale);

    state = wound(low.state, high, 2000);
    const elevated = nextHeal(state, high);
    near(elevated.hp, attack);
    near(elevated.ep, attack * ratio);
});
