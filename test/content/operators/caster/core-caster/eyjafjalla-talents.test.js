// Contract: [operator content](../../../../../docs/architecture/content.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { spawn } from "../../../../helpers/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/operator.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { createCardDefinition } from "../../../../helpers/deployable.js";
import { damage, parameters as damageParameters } from "../../../../helpers/vitality.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as rng from "../../../../../dist/core/common/rng.js";
import * as units from "../../../../../dist/core/unit/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { invincible } from "../../../../../dist/core/effects/protection.js";
import { install, remove as removeEffect } from "../../../../../dist/core/effect/index.js";
import { allyUntargetable } from "../../../../../dist/core/effects/visibility.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { create } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/unit.js";
import { resolve } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/parameters.js";
import { createRosterEffects } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/talent.js";

const profile = { elite: 2, level: 90, potential: 3, trust: 100, module: null, skillIndex: 2, skillLevel: 7 };
const moduleX = "uniequip_002_amgoat";
const moduleY = { id: "uniequip_003_amgoat", level: 3 };
const targetable = { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0), restrictions: [] };
const caster = {
    id: "caster", hooks: Hooks.empty(), classification: {
        type: "OPERATOR", side: "ALLY", profession: "CASTER", subProfession: "CORE_CASTER", extraProfessions: [], groupTags: [],
    },
    offense: { attack: attribute(100) }, targetable, vitality: vitality(1000), presence: {},
    occupancy: { slot: "OCCUPANT" }, deployable: { retreatRestrictions: [], refund: null },
};
const groundCaster = { ...caster, layer: { type: "GROUND" } };

function eyja(state, configuration, position = [1, 1]) {
    const parameters = resolve({ ...profile, ...configuration }, tables);
    return spawn(state, create(parameters), position, { occupancy: { tile: position, direction: "RIGHT" }, facing: { direction: "RIGHT" } });
}
function receiver(state, tile, definition = groundCaster) {
    return spawn(state, definition, tile, { occupancy: { tile, direction: "RIGHT" } });
}
function enemy(state, position, rank, layer = "AIR") {
    return spawn(state, {
        id: "enemy", hooks: Hooks.empty(), targetable: { ...targetable, hatred: "ROUTE_DISTANCE" }, vitality: vitality(1000), presence: {},
        ...(layer === null ? {} : { layer: { type: layer } }),
        classification: { type: "ENEMY", side: "ENEMY", rank, filterTags: [] },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 1 } },
    }, position);
}

const attack = (state, ref) => resolveAttack(state, ref.get(state));

test("Flame Breath grants attack to existing and later casters and ends with its source", () => {
    const earlier = receiver(battle(), [0, 0]);
    const source = eyja(earlier.state, { elite: 1, level: 80, skillIndex: 0, potential: 6 });
    const later = receiver(source.state, [2, 0]);
    assert.equal(attack(later.state, earlier.ref), 100 * 1.09);
    assert.equal(attack(later.state, later.ref), 100 * 1.09);
    assert.equal(attack(later.state, source.ref), source.ref.get(later.state).definition.offense.attack.default * 1.09);
    const withdrawn = units.remove(later.state, source.ref, { reason: "RETREAT" });
    assert.equal(attack(withdrawn, earlier.ref), 100);
    assert.equal(attack(withdrawn, later.ref), 100);
});

test("ordinary Flame Breath samples ally targetability on entry in single-player battles", () => {
    const blocked = receiver(battle(), [0, 0]);
    const effect = { source: null, scopes: [], resistable: false, expiration: { type: "INFINITE" }, enabled: true };
    const protectedAlly = install(blocked.state, blocked.ref, allyUntargetable, effect);
    const source = eyja(protectedAlly.state, { elite: 1, level: 80, skillIndex: 0 });
    const layerless = receiver(source.state, [3, 0], caster);
    const eligible = receiver(layerless.state, [2, 0]);
    const newlyProtected = install(eligible.state, eligible.ref, allyUntargetable, effect);
    let state = removeEffect(newlyProtected.state, protectedAlly.value);
    state = units.update(state, eligible.ref, disappear());
    for (let i = 0; i < 31; i++) state = step(state, []);
    assert.equal(attack(state, blocked.ref), 100);
    assert.equal(attack(state, layerless.ref), 100);
    assert.equal(attack(state, eligible.ref), 100 * 1.07);
});

test("the upgraded Flame Breath selects caster cards before Eyjafjalla deploys", () => {
    for (const [level, expectedAttack] of [[2, 118], [3, 122]]) {
        const parameters = resolve({ ...profile, module: { id: moduleX, level } }, tables);
        const initial = battle([], { initialEffects: createRosterEffects(parameters), initialCards: [{ definition: createCardDefinition(), unitDefinition: caster }] });
        const withoutCard = receiver(initial, [0, 0]);
        const [card] = cards.all(withoutCard.state);
        const deployed = cards.deploy(withoutCard.state, { card: card.ref, tilePosition: [2, 0], direction: "RIGHT", quote: null, restrictions: [] });
        assert.equal(attack(deployed.state, withoutCard.ref), 100);
        assert.equal(attack(deployed.state, deployed.value), expectedAttack);
    }
});

test("only X2 and X3 Flame Breath provide a roster effect", () => {
    for (const configuration of [
        { elite: 0, level: 1, skillIndex: 0, skillLevel: 1 },
        {},
        { module: { id: moduleX, level: 1 } },
        { module: moduleY },
    ]) {
        const parameters = resolve({ ...profile, ...configuration }, tables);
        assert.deepEqual(createRosterEffects(parameters), []);
    }
});

test("upgraded Flame Breath does not grant the roster effect merely by spawning Eyjafjalla", () => {
    const initial = battle([], { initialCards: [{ definition: createCardDefinition(), unitDefinition: caster }] });
    const source = eyja(initial, { module: { id: moduleX, level: 3 } });
    const [card] = cards.all(source.state);
    const deployed = cards.deploy(source.state, { card: card.ref, tilePosition: [2, 0], direction: "RIGHT", quote: null, restrictions: [] });
    assert.equal(attack(deployed.state, deployed.value), 100);
    assert.equal(attack(deployed.state, source.ref), source.ref.get(deployed.state).definition.offense.attack.default);
});

test("Wild Fire checks enemy grid positions once at deployment and draws SP before attack speed", () => {
    const parameters = resolve({ ...profile, module: moduleY }, tables);
    const initial = parameters.skill.sp.initial;
    const setup = (x, layer, absent = false) => {
        const boss = enemy(battle([], { rngState: 7 }), [x, 1], "BOSS", layer);
        const protectedState = install(boss.state, boss.ref, invincible, { source: null, scopes: [], resistable: false, expiration: { type: "INFINITE" }, enabled: true }).state;
        return eyja(absent ? units.update(protectedState, boss.ref, disappear()) : protectedState, { module: moduleY });
    };
    const within = setup(4.49);
    assert.equal(within.ref.get(within.state).skill.sp.value, initial + 19);
    assert.equal(resolveSpeed(within.ref.get(within.state)), 115);
    assert.equal(within.state.execution.rngState, 7);
    for (const { ref, state } of [setup(4.51), setup(4.49, null), setup(4.49, "AIR", true)]) {
        const sp = rng.int(7, 10, 20);
        const speed = rng.int(sp.state, 6, 16);
        assert.equal(ref.get(state).skill.sp.value, initial + sp.value);
        assert.equal(resolveSpeed(ref.get(state)), 100 + speed.value);
        assert.equal(state.execution.rngState, speed.state);
    }
});

test("module Y gains SP during calculation against an elite even if the hit is rejected", () => {
    const source = eyja(battle(), { module: { ...moduleY, level: 1 } });
    const normal = enemy(source.state, [3, 0], "NORMAL");
    const elite = enemy(normal.state, [4, 0], "ELITE");
    const protectedState = install(elite.state, elite.ref, invincible, { source: null, scopes: [], resistable: false, expiration: { type: "INFINITE" }, enabled: true }).state;
    const sp = (state) => source.ref.get(state).skill.sp.value;
    const hit = (state, target) => damage(state, { parameters: damageParameters(100, "ARTS"), source: source.ref, target, applyWay: "RANGED" });
    const ordinary = hit(protectedState, normal.ref);
    assert.equal(sp(ordinary.state), sp(protectedState));
    const blocked = hit(ordinary.state, elite.ref);
    assert.equal(blocked.value.type, "REJECTED");
    assert.equal(sp(blocked.state), sp(ordinary.state) + 1);
});
