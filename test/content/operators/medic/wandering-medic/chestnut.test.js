// Contract: [Content](../../../../../docs/architecture/content.md), [Resource](../../../../../docs/architecture/resource.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { resolve } from "../../../../../dist/content/operators/medic/wandering-medic/chestnut/parameters.js";
import { create } from "../../../../../dist/content/operators/medic/wandering-medic/chestnut/unit.js";
import { targets } from "../../../../../dist/content/operators/medic/wandering-medic/targeting.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { setTauntContribution } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { get as tileAt } from "../../../../../dist/core/battlefield/map/map.js";
import { update as changeTile } from "../../../../../dist/core/battlefield/tile.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveSpeed, start } from "../../../../../dist/core/unit/capability/action/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { disarm, stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { allyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { elemental, attribute } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { unit } from "../../../../helpers/action-fixture.js";
import { spawn } from "../../../../helpers/unit.js";
import { battle } from "../../../../helpers/battle.js";

const tables = await loadTables();
const base = {elite: 2, level: 70, potential: 5, skillLevel: 10, module: {id: "uniequip_002_chnut", level: 3}, trust: 100, skillIndex: 0};
const attack = 389 + 35 + 15 + 30;
const groundScale = 1.3;
const ratio = 0.6;
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} ≠ ${expected}`);

function setup(skillIndex, highMaxEp = 5000) {
    const actor = spawn(battle(), create(resolve({...base, skillIndex}, tables)), [0,1], {
        occupancy: {tile: [0,1], direction: "RIGHT"}, facing: {direction: "RIGHT"},
    });
    const ally = {...unit(1, {side: "ALLY", hp: 10000}).definition, occupancy: {slot: "OCCUPANT"},
        elemental: {...elemental(allyBursts), maxEp: attribute(5000, 1)},
    };
    const ground = spawn(actor.state, ally, [1,1], {occupancy: {tile: [1,1], direction: null}});
    const tile = [2,1];
    const field = ground.state.battlefield;
    const high = spawn({...ground.state, battlefield: changeTile(field, tile, {...tileAt(field.map, tile).state, elevation: "HIGHLAND"})},
        {...ally, elemental: {...ally.elemental, maxEp: attribute(highMaxEp, 1)}}, tile, {occupancy: {tile, direction: null}});
    const side = spawn(high.state, ally, [1,2], {occupancy: {tile: [1,2], direction: null}});
    return {state: side.state, medic: actor.ref, ground: ground.ref, high: high.ref, side: side.ref};
}

function injure(state, target, power) {
    const request = {source: null, target, parameters: {type: "BURN", power}, nature: "DAMAGE", applyWay: "NONE", attackType: "NONE"};
    return ep.applyDamage(request, ep.calculateDamage(state, request, null), null).state;
}
function wound(state, target, power) {
    return damage(state, {source: null, target, parameters: parameters(power, "TRUE")}).state;
}
function cast(state, medic) {
    const result = skills.activate(state, skills.ref(medic.get(state).skill), null);
    assert.ok(result.value);
    return result.state;
}
function nextHeal(state, target) {
    const limit = state.tick + 150;
    while (state.tick <= limit) {
        state = step(state, []);
        const hits = state.events.filter(e => e.type === "HEAL" || e.type === "ELEMENTAL_INJURY_HEALED");
        if (hits.length) {
            assert.deepEqual(hits.map(e => [e.targetUnitId, e.type]), [[target.id, "HEAL"], [target.id, "ELEMENTAL_INJURY_HEALED"]]);
            return {state, hp: hits[0].amount, ep: hits[1].amount};
        }
    }
    assert.fail("no healing within the next five seconds");
}

test("equal HP ratios are compared by absolute remaining EP across different maxima", () => {
    const {state: initial, medic, ground, high} = setup(0, 1000);
    let state = wound(initial, ground, 1000);
    state = wound(state, high, 1000);
    state = injure(state, ground, 3900);
    const {range} = resolve({...base, skillIndex: 0}, tables);
    for (const epFirst of [false, true]) {
        assert.deepEqual(targets(state, medic.get(state), range, epFirst), [high]);
    }
});

test("Chestnut resolves the Wandering Medic trait, ground talent and charge unlocks across promotions and module stages", () => {
    const build = overrides => resolve({...base, ...overrides}, tables);
    const rookie = build({elite: 0, level: 1, potential: 1, module: null, trust: 0, skillLevel: 1});
    assert.equal(rookie.ratio, 0.5);
    assert.equal(rookie.groundScale, 1);
    assert.equal(rookie.skill.sp.capacity, 20);
    assert.equal(build({module: null, elite: 1, level: 60, skillLevel: 7}).groundScale, 1.13);
    assert.equal(build({module: {...base.module, level: 1}}).ratio, 0.6);
    assert.equal(build({module: {...base.module, level: 2}, potential: 1}).groundScale, 1.25);
    assert.equal(build({}).attributes.attack, attack);
    assert.equal(build({}).groundScale, 1.3);
    assert.equal(build({}).skill.sp.capacity, 20);
    assert.equal(build({}).skill.cost, 10);
    assert.throws(() => build({level: 39}));
    assert.throws(() => build({module: null, elite: 0, level: 45, skillLevel: 1, skillIndex: 1}));
});

test("Chestnut S1 spends one charge per cast and prefers elemental injury even at full HP", () => {
    const {state: initial, medic, ground, high} = setup(0);
    let state = wound(initial, high, 4000);
    state = injure(state, ground, 1500);
    state = injure(state, high, 1000);
    state = skills.modify(state, medic, 20, false).state;
    state = cast(state, medic);
    assert.equal(medic.get(state).skill.sp.value, 10);
    const first = nextHeal(state, ground);
    close(first.hp, 0);
    close(first.ep, attack * ratio * 3 * groundScale);
    state = first.state;
    while (medic.get(state).skill.activation !== null) state = step(state, []);
    state = cast(state, medic);
    assert.equal(medic.get(state).skill.sp.value, 0);
    const second = nextHeal(state, high);
    close(second.hp, attack);
    close(second.ep, attack * ratio * 3);
});

test("disarm interrupts Chestnut's normal healing but does not prevent her independent S1 cast", () => {
    const {state: initial, medic, ground} = setup(0);
    let state = wound(initial, ground, 1000);
    state = injure(state, ground, 1500);
    state = skills.modify(state, medic, 20, false).state;
    const slot = medic.get(state).action.actions.get("normal-heal").ref;
    const ordinary = start(state, slot);
    assert.ok(ordinary.value);
    state = effects.install(ordinary.state, medic, disarm, {
        source: null, scopes: [], resistable: false, expiration: {type: "INFINITE"}, enabled: true,
    }).state;
    assert.equal(ordinary.value.get(state), undefined);
    state = cast(state, medic);
    const restored = nextHeal(state, ground);
    close(restored.hp, attack);
    close(restored.ep, attack * ratio * 3 * groundScale);
    assert.equal(medic.get(restored.state).skill.sp.value, 10);
});

test("Chestnut S2 resolves duration in ticks and expires at its declared boundary", () => {
    const config = resolve({...base, skillIndex: 1}, tables);
    assert.equal(config.skill.durationTicks, 1050);
    const {state: initial, medic} = setup(1);
    let state = cast(skills.modify(initial, medic, 70, false).state, medic);
    const end = state.tick + config.skill.durationTicks;
    assert.deepEqual(medic.get(state).skill.activation.duration, { type: "TIME", endsAtTick: end });
    state = skills.advance({...state, tick: end - 1}, medic);
    assert.ok(medic.get(state).skill.activation);
    state = skills.advance({...state, tick: end}, medic);
    assert.equal(medic.get(state).skill.activation, null);
    assert.equal(resolveSpeed(medic.get(state)), 100);
    assert.deepEqual(medic.get(state).range.tiles, config.range);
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
    close(first.hp, attack);
    close(first.ep, attack * ratio * groundScale);
    const second = nextHeal(first.state, ground);
    close(second.hp, attack * 1.5);
    close(second.ep, attack * 1.5 * ratio * groundScale);
    state = wound(second.state, high, 4500);
    const third = nextHeal(state, high);
    close(third.hp, attack);
    close(third.ep, attack * ratio);
    state = skills.finish(third.state, skills.ref(medic.get(third.state).skill.activation));
    assert.deepEqual(medic.get(state).range.tiles, config.range);
    assert.equal(resolveSpeed(medic.get(state)), 100);
    const ordinary = nextHeal(state, side);
    close(ordinary.hp, attack);
});

test("stun before Chestnut's S1 release cancels the cast and preserves her other charge", () => {
    const {state: initial, medic, ground} = setup(0);
    let state = skills.modify(injure(initial, ground, 1500), medic, 20, false).state;
    state = cast(state, medic);
    state = effects.install(state, medic, stun, {
        source: null, scopes: [], resistable: false, expiration: {type: "INFINITE"}, enabled: true,
    }).state;
    assert.equal(medic.get(state).skill.activation, null);
    assert.equal(medic.get(state).skill.sp.value, 10);
    for (let i = 0; i < 32; i++) state = step(state, []);
    assert.equal(ground.get(state).elemental.ep.BURN, 3500);
});

test("Chestnut S2 clears the shared healing cooldown on both mode transitions", () => {
    const {state: initial, medic, ground} = setup(1);
    let state = skills.modify(wound(initial, ground, 7000), medic, 70, false).state;
    const slot = medic.get(state).action.actions.get("normal-heal").ref;
    const ordinary = start(state, slot);
    assert.ok(ordinary.value);
    assert.ok(slot.get(ordinary.state).cooldown.readyAtTick > ordinary.state.tick);

    state = cast(ordinary.state, medic);
    assert.equal(slot.get(state).execution, null);
    assert.equal(slot.get(state).cooldown.readyAtTick, state.tick);
    const focused = start(state, slot);
    assert.ok(focused.value);
    assert.ok(slot.get(focused.state).cooldown.readyAtTick > focused.state.tick);

    state = skills.finish(focused.state, skills.ref(medic.get(focused.state).skill.activation));
    assert.equal(slot.get(state).execution, null);
    assert.equal(slot.get(state).cooldown.readyAtTick, state.tick);
    assert.ok(start(state, slot).value);
});

test("Chestnut's ground heal scale is selected by talent identity rather than slot order", () => {
    const id = "char_4041_chnut";
    const character = structuredClone(tables.characters[id]);
    const unrelated = structuredClone(character.talents[0]);
    for (const candidate of unrelated.candidates) {
        candidate.prefabKey = "2";
        candidate.blackboard = [];
    }
    character.talents.unshift(unrelated);
    const source = { ...tables, characters: { ...tables.characters, [id]: character } };
    const profile = { ...base, module: null };
    assert.equal(resolve(profile, source).groundScale, resolve(profile, tables).groundScale);
});

test("Chestnut resolves equal HP and EP by UID without a late taunt comparison", () => {
    const {state: initial, medic, ground, high} = setup(0);
    let state = wound(wound(initial, ground, 1000), high, 1000);
    state = injure(injure(state, ground, 1000), high, 1000);
    state = update(state, high, setTauntContribution({
        id: "taunt", group: null, value: [modifier({addition: 2})],
    }));
    const {range} = resolve(base, tables);
    for (const epFirst of [false, true]) {
        assert.deepEqual(targets(state, medic.get(state), range, epFirst), [ground]);
    }
});
