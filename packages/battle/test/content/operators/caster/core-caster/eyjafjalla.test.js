// Contract: [Eyjafjalla](../../../../../../../docs/content/operators/caster/core-caster/eyjafjalla.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { spawn } from "../../../../helpers/unit.js";
import { battle, player } from "../../../../helpers/battle.js";
import { advanceTo, advanceUntil, chargeAndActivate, near, placeOperator, target as spawnTarget } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { tables } from "../../../../helpers/tables.js";
import { createCardDefinition } from "../../../../helpers/deployable.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { isContentEvent, step } from "../../../../../dist/core/battle/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import * as units from "../../../../../dist/core/unit/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { resolveResistance } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { camouflage, invisible, allyUntargetable } from "../../../../../dist/core/effects/visibility.js";
import { invincible } from "../../../../../dist/core/effects/protection/index.js";
import { forHost, install, remove as removeEffect, setEnabled } from "../../../../../dist/core/effect/index.js";
import { disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import * as rng from "../../../../../dist/core/common/rng.js";
import { create, createCard } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/unit.js";
import { resolve } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/parameters.js";
import { createRosterEffects } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/talent.js";

const base = { elite: 0, level: 1, skillIndex: 0, skillLevel: 1, potential: 1, trust: 0, module: null };
const max = { ...base, elite: 2, level: 90, skillLevel: 10, trust: 100 };
const ignitionProfile = { ...base, elite: 1, level: 60, skillIndex: 1, skillLevel: 7 };
const talentProfile = { ...max, potential: 3, skillIndex: 2, skillLevel: 7 };
const moduleX = "uniequip_002_amgoat";
const moduleY = { id: "uniequip_003_amgoat", level: 3 };

function caster(configuration = {}, rngState = 7) {
    return placeOperator(battle([], { rngState }), create(resolve({ ...max, ...configuration }, tables)), [2, 1]);
}

function artsTarget(state, position, { resistance = 50, layer = "GROUND", taunt = 0, rank = "NORMAL" } = {}) {
    return spawnTarget(state, position, {
        layer: { type: layer }, rank: { value: rank },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(taunt, -2, 2), restrictions: [] },
        vitality: vitality(10000, { resistance: attribute(resistance, 0, 100) }),
    });
}

function ignition(configuration = {}) {
    return placeOperator(battle(), create(resolve({ ...ignitionProfile, ...configuration }, tables)), [1, 1]);
}

function conceal(state, target, effect) {
    return install(state, target, effect, { source: null, scopes: [], resistable: false, durable: false, expiration: { type: "INFINITE" }, enabled: true }).state;
}

const targetable = { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0), restrictions: [] };
const allyCaster = {
    id: "allyCaster", hooks: Hooks.empty(), side: { value: "ALLY" }, profession: { base: "CASTER", sub: "CORE_CASTER", extra: [] }, tags: { groups: [], filters: [] },
    offense: { attack: attribute(100) }, targetable, vitality: vitality(1000), presence: {},
    occupancy: { slot: "OCCUPANT" }, ownership: {}, deployable: { placement: "RANGED", placementRestrictions: [], retreatRestrictions: [], refund: null },
};
const groundCaster = { ...allyCaster, layer: { type: "GROUND" } };

function eyja(state, configuration, position = [1, 1]) {
    const parameters = resolve({ ...talentProfile, ...configuration }, tables);
    return placeOperator(state, create(parameters), position);
}
function receiver(state, tile, definition = groundCaster) {
    return spawn(state, definition, tile, { occupancy: { tile, direction: "RIGHT" } });
}
const attack = (state, ref) => resolveAttack(state, ref.get(state));

test("Double Chant adds attack only on repeated casts in the same deployment", () => {
    const parameters = resolve(base, tables);
    let state = battle([], {
        initialCards: [{ definition: createCard(parameters), unitDefinition: create(parameters) }],
        deployment: { costCeiling: 99, dp: { initial: 99, min: 0, max: 99, recoveryInterval: null }, slot: { limit: null } },
    });
    const [card] = cards.all(state, player(state));
    function deploy() {
        const deployed = deployUnit(state, { card: card.ref, tilePosition: [1, 0], direction: "RIGHT", quote: null });
        assert.ok(deployed.value);
        state = deployed.state;
        return deployed.value;
    }
    function cast(source, expectedAttack) {
        state = skills.modify(state, source, 45, false).state;
        state = step(state, [{ type: "SKILL", ref: source, operation: "ACTIVATE" }]);
        assert.equal(actions.resolveSpeed(source.get(state)), 130);
        assert.equal(resolveAttack(state, source.get(state)), expectedAttack);
    }
    const first = deploy();
    cast(first, 292);
    state = advanceTo(state, state.tick + 750);
    assert.equal(actions.resolveSpeed(first.get(state)), 100);
    cast(first, 292 * 1.3);
    state = retreat(state, first);
    state = advanceTo(state, state.tick + 2100);
    const next = deploy();
    assert.notEqual(first, next);
    cast(next, 292);
});

test("Ignition reduces resistance before impact and loses only the extra main hit on retreat", () => {
    const caster = ignition();
    let state = skills.modify(caster.state, caster.ref, 6, true).state;
    const primary = artsTarget(state, [3, 1], { taunt: 1 });
    const camouflaged = artsTarget(primary.state, [3, 2]);
    const hidden = artsTarget(camouflaged.state, [3, 0]);
    const distant = artsTarget(hidden.state, [5, 1]);
    state = conceal(conceal(distant.state, camouflaged.ref, camouflage), hidden.ref, invisible);
    const attack = resolveAttack(state, caster.ref.get(state));
    state = advanceUntil(state, current => projectiles.all(current).some(() => true), 40);
    const flight = conceal(state, primary.ref, invisible);
    const impact = current => advanceUntil(current, s => !projectiles.all(s).some(() => true), 30);
    state = impact(flight);
    assert.equal(resolveResistance(state, primary.ref.get(state)), 40);
    assert.equal(resolveResistance(state, camouflaged.ref.get(state)), 50);
    near(primary.ref.get(state).vitality.health.hp, 10000 - 2 * attack * 1.55 * 0.6);
    near(camouflaged.ref.get(state).vitality.health.hp, 10000 - attack * 1.55 * 0.5);
    assert.equal(hidden.ref.get(state).vitality.health.hp, 10000);
    assert.equal(distant.ref.get(state).vitality.health.hp, 10000);

    const retired = impact(retreat(flight, caster.ref));
    near(primary.ref.get(retired).vitality.health.hp, 10000 - attack * 1.55 * 0.6);
    near(camouflaged.ref.get(retired).vitality.health.hp, 10000 - attack * 1.55 * 0.5);
});

test("Volcano replaces the last independently drawn volley target with the missing primary", () => {
    const source = caster({ skillIndex: 2 }, 28);
    const config = resolve({ ...max, skillIndex: 2 }, tables);
    const front = artsTarget(source.state, [4, 1], { resistance: 60 });
    let state = front.state;
    const victims = [front.ref];
    for (let i = 0; i < 7; i++) {
        const target = artsTarget(state, [1, 1], { resistance: 60, layer: i % 2 === 0 ? "AIR" : "GROUND" });
        state = target.state;
        victims.push(target.ref);
    }
    const active = chargeAndActivate(state, source.ref, 80);
    const start = current => current.events.find(e => isContentEvent(e, attackStarted));
    state = advanceUntil(active.state, start, 3);
    // Seed 28 draws [5, 6, 1, 4, 0, 2] at startup and [0, 7, 4, 1, 3, 2] for the volley.
    assert.equal(start(state).payload.target, victims[5]);
    state = advanceUntil(state, current => projectiles.all(current).some(() => true), 30);
    const volley = projectiles.all(state).map(bolt => bolt.ref).toArray();
    assert.equal(volley.length, config.skill.maxTargets);
    state = advanceUntil(state, current => volley.every(ref => ref.get(current) === undefined), 16);
    const hit = victims.filter(target => target.get(state).vitality.health.hp < 10000);
    assert.deepEqual(hit, [0, 1, 3, 4, 5, 7].map(i => victims[i]));
});

test("Flame Breath samples eligibility on attachment and entry and ends with its source", () => {
    const earlier = receiver(battle(), [0, 0]);
    const blocked = receiver(earlier.state, [3, 0]);
    const effect = { source: null, scopes: [], resistable: false, durable: false, expiration: { type: "INFINITE" }, enabled: true };
    const protectedAlly = install(blocked.state, blocked.ref, allyUntargetable, effect);
    const source = eyja(protectedAlly.state, { elite: 1, level: 80, skillIndex: 0 });
    const later = receiver(source.state, [2, 0]);
    let state = later.state;
    assert.equal(attack(state, earlier.ref), 107);
    assert.equal(attack(state, blocked.ref), 100);
    assert.equal(attack(state, later.ref), 107);

    state = removeEffect(state, protectedAlly.value);
    state = install(state, later.ref, allyUntargetable, effect).state;
    state = units.update(state, later.ref, disappear());
    state = advanceTo(state, state.tick + 31);
    assert.equal(attack(state, blocked.ref), 100);
    assert.equal(attack(state, later.ref), 107);

    state = units.remove(state, source.ref, { reason: "RETREAT" });
    assert.equal(attack(state, earlier.ref), 100);
    assert.equal(attack(state, later.ref), 100);
});

function sampleAttack(state, card) {
    return cards.queryUnit(state, card, resolveAttack);
}

test("upgraded Flame Breath follows eligible caster cards through addition, suspension and removal", () => {
    const parameters = resolve({ ...talentProfile, module: { id: moduleX, level: 2 } }, tables);
    const casterCard = { definition: createCardDefinition(), unitDefinition: allyCaster };
    const extra = { ...allyCaster, profession: { base: "GUARD", sub: "LORD", extra: ["CASTER"] } };
    const initial = battle([], {
        rosterEffects: createRosterEffects(parameters),
        initialCards: [
            casterCard,
            { definition: createCard(parameters), unitDefinition: create(parameters) },
            { ...casterCard, unitDefinition: extra },
            { ...casterCard, unitDefinition: { ...allyCaster, side: { value: "ENEMY" } } },
        ],
        deployment: { costCeiling: 99, dp: { initial: 99, min: 0, max: 99, recoveryInterval: null }, slot: { limit: null } },
    });
    const [breath] = forHost(initial, player(initial));
    const [card, sourceCard, guard, enemy] = cards.all(initial, player(initial));
    assert.equal(sampleAttack(initial, guard.ref), 100);
    assert.equal(sampleAttack(initial, enemy.ref), 100);

    const withoutCard = receiver(initial, [0, 0]);
    let state = withoutCard.state;
    function addCaster() {
        const added = cards.initialize(state, player(state), casterCard);
        state = cards.add(added.state, added.value);
        return added.value.ref;
    }
    function deploy(card, tilePosition) {
        const result = deployUnit(state, { card, tilePosition, direction: "RIGHT", quote: null });
        assert.ok(result.value);
        state = result.state;
        return result.value;
    }

    const later = addCaster();
    assert.equal(sampleAttack(state, card.ref), 118);
    assert.equal(sampleAttack(state, later), 118);
    const first = deploy(card.ref, [2, 0]);
    const second = deploy(later, [3, 0]);
    assert.equal(attack(state, withoutCard.ref), 100);
    assert.equal(attack(state, first), 118);
    assert.equal(attack(state, second), 118);
    const source = deploy(sourceCard.ref, [1, 1]);
    near(attack(state, source), parameters.attributes.attack * 1.18);

    state = setEnabled(state, breath.ref, false);
    const paused = addCaster();
    assert.equal(sampleAttack(state, paused), 100);
    assert.equal(sampleAttack(state, later), 100);
    assert.equal(attack(state, first), 100);
    assert.equal(attack(state, second), 100);
    const third = deploy(paused, [4, 0]);
    assert.equal(attack(state, third), 100);

    state = setEnabled(state, breath.ref, true);
    assert.equal(sampleAttack(state, paused), 118);
    assert.equal(attack(state, withoutCard.ref), 100);
    assert.equal(attack(state, first), 118);
    assert.equal(attack(state, third), 118);
    const resumed = addCaster();
    assert.equal(sampleAttack(state, resumed), 118);

    state = removeEffect(state, breath.ref);
    const after = addCaster();
    assert.equal(sampleAttack(state, after), 100);
    assert.equal(sampleAttack(state, resumed), 100);
    assert.equal(attack(state, first), 100);
    assert.equal(attack(state, third), 100);
});

test("roster and field Flame Breath compete by strength, but only roster sources affect sampling", () => {
    const [strong, weak] = [3, 2].map(level =>
        createRosterEffects(resolve({ ...talentProfile, module: { id: moduleX, level } }, tables))[0]);
    const initial = battle([], {
        rosterEffects: [weak, strong],
        initialCards: [{ definition: createCardDefinition(), unitDefinition: groundCaster }],
    });
    const roster = definition => forHost(initial, player(initial)).find(effect => effect.definition === definition).ref;
    const [card] = cards.all(initial, player(initial));
    const ordinary = eyja(initial, { elite: 1, level: 80, skillIndex: 0 });
    const deployed = deployUnit(ordinary.state, { card: card.ref, tilePosition: [2, 0], direction: "RIGHT", quote: null });
    let state = deployed.state;
    assert.equal(sampleAttack(state, card.ref), 122);
    assert.equal(attack(state, deployed.value), 122);
    state = removeEffect(state, roster(strong.definition));
    assert.equal(sampleAttack(state, card.ref), 118);
    assert.equal(attack(state, deployed.value), 118);
    state = removeEffect(state, roster(weak.definition));
    assert.equal(sampleAttack(state, card.ref), 100);
    assert.equal(attack(state, deployed.value), 107);
});

test("Wild Fire checks enemy grid positions once at deployment and draws SP before attack speed", () => {
    const parameters = resolve({ ...talentProfile, module: moduleY }, tables);
    const initial = parameters.skill.sp.initial;
    const setup = (absent = false) => {
        const boss = spawnTarget(battle([], { rngState: 7 }), [4.49, 1], {
            layer: { type: "AIR" }, rank: { value: "BOSS" }, vitality: vitality(1000),
        });
        const protectedState = install(boss.state, boss.ref, invincible, { source: null, scopes: [], resistable: false, durable: false, expiration: { type: "INFINITE" }, enabled: true }).state;
        return { ...eyja(absent ? units.update(protectedState, boss.ref, disappear()) : protectedState, { module: moduleY }), boss: boss.ref };
    };
    const within = setup();
    assert.equal(within.ref.get(within.state).skill.sp.value, initial + 19);
    assert.equal(actions.resolveSpeed(within.ref.get(within.state)), 115);
    assert.equal(within.state.execution.rngState, 7);
    const departed = advanceTo(units.update(within.state, within.boss, disappear()), within.state.tick + 31);
    assert.equal(actions.resolveSpeed(within.ref.get(departed)), 115);
    assert.equal(departed.execution.rngState, 7);
    {
        const { ref, state } = setup(true);
        const sp = rng.int(7, 10, 20);
        const speed = rng.int(sp.state, 6, 16);
        assert.equal(ref.get(state).skill.sp.value, initial + sp.value);
        assert.equal(actions.resolveSpeed(ref.get(state)), 100 + speed.value);
        assert.equal(state.execution.rngState, speed.state);
    }
});
