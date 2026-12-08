// Contract: [Eyjafjalla](../../../../../docs/content/operators/caster/core-caster/eyjafjalla.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { spawn } from "../../../../helpers/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, advanceUntil, chargeAndActivate, near, placeOperator, target as spawnTarget } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { tables } from "../../../../helpers/tables.js";
import { createCardDefinition } from "../../../../helpers/deployable.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as units from "../../../../../dist/core/unit/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack, setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { resolveResistance } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { camouflage, invisible, allyUntargetable } from "../../../../../dist/core/effects/visibility.js";
import { invincible } from "../../../../../dist/core/effects/protection.js";
import { install, remove as removeEffect } from "../../../../../dist/core/effect/index.js";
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
    return install(state, target, effect, { source: null, scopes: [], resistable: false, expiration: { type: "INFINITE" }, enabled: true }).state;
}

test("Ignition's charge capacity changes at the selected skill ranks", () => {
    const levels = [1, 4, 7, 8, 10].map(skillLevel =>
        resolve({ ...max, skillLevel, skillIndex: 1 }, tables).skill);
    assert.deepEqual(levels.map(skill => [skill.cost, skill.sp.capacity]), [[7, 7], [7, 14], [6, 12], [6, 18], [5, 15]]);
});

test("CCR module talent upgrades keep the other talent's potential bonus", () => {
    const select = (id, level) => resolve({ ...max, potential: 6, module: { id, level } }, tables);
    const x3 = select(moduleX, 3);
    assert.deepEqual([x3.flameBreath.attackBonus, x3.wildFire.spMin, x3.wildFire.spMax], [0.24, 10, 20]);
    const y2 = resolve({ ...max, module: { id: moduleY.id, level: 2 } }, tables);
    assert.deepEqual([y2.wildFire.spMin, y2.wildFire.spMax], [7, 16]);
    const y3 = select(moduleY.id, 3);
    assert.deepEqual(y3.flameBreath, { roster: false, attackBonus: 0.16 });
});

test("Double Chant adds attack only on repeated casts in the same deployment", () => {
    const parameters = resolve(base, tables);
    let state = battle([], {
        initialCards: [{ definition: createCard(parameters), unitDefinition: create(parameters) }],
        deployment: { costCeiling: 99, dp: { initial: 99, min: 0, max: 99, recoveryInterval: null }, slot: { limit: null } },
    });
    const [card] = cards.all(state);
    function deploy() {
        const deployed = cards.deploy(state, { card: card.ref, tilePosition: [1, 0], direction: "RIGHT", quote: null, restrictions: [] });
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


test("Eyjafjalla launches at the aerial target on frame 20 and a bolt already in flight outlives withdrawal", () => {
    const source = caster({ module: { id: "uniequip_002_amgoat", level: 1 } });
    const target = artsTarget(source.state, [5.08, 1], { resistance: 60, layer: "AIR" });
    const state = advanceUntil(target.state, current => projectiles.all(current).some(() => true), 30);
    const launched = [...projectiles.all(state)][0];
    const ordinary = source.ref.get(state).action.actions.get("normal-attack");
    assert.equal(launched.state.launchedAtTick - ordinary.execution.startedAtTick, 20);
    const withdrawn = units.remove(state, source.ref, { reason: "RETREAT" });
    const attack = resolveAttack(state, source.ref.get(state));
    const hit = current => target.ref.get(current).vitality.health.hp < 10000;
    const withSource = advanceUntil(state, hit, 15);
    const boosted = units.update(state, source.ref, setAttackContribution({
        id: "mid-flight-attack-bonus", group: null, value: [modifier({ multiplier: 1 })],
    }));
    const boostedAttack = resolveAttack(boosted, source.ref.get(boosted));
    assert.ok(boostedAttack > attack);
    const withBoost = advanceUntil(boosted, hit, 15);
    const withoutSource = advanceUntil(withdrawn, hit, 15);
    // Nine steps at 10 tiles/s leave 0.08 tiles, inside the 0.1 arrival tolerance.
    assert.equal(withSource.tick - state.tick, 9);
    const damage = current => 10000 - target.ref.get(current).vitality.health.hp;
    assert.ok(Math.abs(damage(withSource) - attack * 0.5) < 1e-8);
    assert.ok(Math.abs(damage(withoutSource) - attack * 0.4) < 1e-8);
    assert.ok(Math.abs(damage(withBoost) - boostedAttack * 0.5) < 1e-8);
});

test("Volcano interrupts the normal attack, includes rear targets, caps distinct victims and restores the normal mode", () => {
    const source = caster({ skillIndex: 2 }, 3);
    const config = resolve({ ...max, skillIndex: 2 }, tables);
    assert.deepEqual(source.ref.get(source.state).range.tiles, config.range);
    const front = artsTarget(source.state, [4, 1], { resistance: 60 });
    let state = advanceUntil(front.state, current => source.ref.get(current).action.actions.get("normal-attack").execution !== null, 3);
    const victims = [front.ref];
    for (let i = 0; i < 7; i++) {
        const target = artsTarget(state, [1, 1], { resistance: 60, layer: i % 2 === 0 ? "AIR" : "GROUND" });
        state = target.state;
        victims.push(target.ref);
    }
    const active = chargeAndActivate(state, source.ref, 80);
    assert.ok(active.value);
    state = active.state;
    assert.deepEqual(source.ref.get(state).range.tiles, config.skill.range);
    assert.equal(source.ref.get(state).action.actions.get("normal-attack").execution, null);
    assert.equal(actions.resolveBaseInterval(source.ref.get(state)), 15);
    state = advanceUntil(state, current => source.ref.get(current).action.actions.get("eyjafjalla/volcano").execution !== null, 3);
    const started = source.ref.get(state).action.actions.get("eyjafjalla/volcano").execution;
    assert.equal(started.state.round.targets[0], front.ref);
    state = advanceUntil(state, current => projectiles.all(current).some(() => true), 30);
    const volley = [...projectiles.all(state)];
    assert.equal(volley.length, 6);
    // Seed 3 selects victim 0 as the trigger. The second draw [1,2,5,3,4,7] misses it.
    assert.deepEqual(volley.map(bolt => victims.indexOf(bolt.state.target)), [1, 2, 5, 3, 4, 0]);
    assert.equal(state.execution.rngState, 2335519092);
    assert.equal(volley[0].state.launchedAtTick - started.startedAtTick, 15);
    assert.ok(volley.every(bolt => bolt.definition.id === "projectile_amgoat_s3"));
    assert.ok(volley.some(bolt => bolt.state.target !== front.ref));
    state = advanceUntil(state, current => victims.filter(target => target.get(current).vitality.health.hp < 10000).length === 6, 16);
    const damage = 10000 - front.ref.get(state).vitality.health.hp;
    assert.ok(Math.abs(damage - 717.36) < 1e-8);
    state = skills.finish(state, active.value);
    assert.deepEqual(source.ref.get(state).range.tiles, config.range);
    assert.equal(actions.resolveBaseInterval(source.ref.get(state)), 48);
    assert.equal(source.ref.get(state).action.actions.get("eyjafjalla/volcano").execution, null);
    state = advanceUntil(state, current => projectiles.all(current).some(bolt => bolt.definition.id === "projectile_amgoat"), 26);
    assert.equal([...projectiles.all(state)].find(bolt => bolt.definition.id === "projectile_amgoat").state.target, front.ref);
});

test("Volcano can begin without a target and its 15-second expiry cancels a pending rear attack", () => {
    const source = caster({ skillIndex: 2 });
    let state = skills.modify(source.state, source.ref, 80, true).state;
    state = step(state, [{ type: "SKILL", ref: source.ref, operation: "ACTIVATE" }]);
    assert.ok(source.ref.get(state).skill.activation);
    state = advanceTo(state, 449);
    const rear = artsTarget(state, [1, 1], { resistance: 60 });
    state = step(rear.state, []);
    assert.ok(source.ref.get(state).action.actions.get("eyjafjalla/volcano").execution);
    state = step(state, []);
    assert.equal(source.ref.get(state).skill.activation, null);
    assert.equal(source.ref.get(state).action.actions.get("eyjafjalla/volcano").execution, null);
    const front = artsTarget(state, [4, 1], { resistance: 60 });
    state = advanceUntil(front.state, current => front.ref.get(current).vitality.health.hp < 10000, 35);
    assert.equal(rear.ref.get(state).vitality.health.hp, 10000);
});

test("Ignition stores charges without a target and applies resistance reduction only to the primary before its two hits", () => {
    const caster = ignition();
    let state = advanceTo(skills.modify(caster.state, caster.ref, 12, true).state, 5);
    assert.equal(caster.ref.get(state).skill.activation, null);
    assert.equal(caster.ref.get(state).skill.sp.value, 12);
    const primary = artsTarget(state, [3, 1], { taunt: 1 });
    const camouflaged = artsTarget(primary.state, [3, 2]);
    const hidden = artsTarget(camouflaged.state, [3, 0]);
    const distant = artsTarget(hidden.state, [5, 1]);
    state = conceal(conceal(distant.state, camouflaged.ref, camouflage), hidden.ref, invisible);
    const attack = resolveAttack(state, caster.ref.get(state));
    state = step(state, []);
    assert.equal(caster.ref.get(state).skill.sp.value, 6);
    state = advanceTo(state, 26);
    assert.equal(primary.ref.get(state).vitality.health.hp, 10000);
    assert.equal(state.battlefield.projectiles.size, 1);
    // The saved primary may become invisible in flight. The explosion still checks secondary candidates.
    state = advanceTo(conceal(state, primary.ref, invisible), 40);
    assert.equal(resolveResistance(state, primary.ref.get(state)), 40);
    assert.equal(resolveResistance(state, camouflaged.ref.get(state)), 50);
    near(primary.ref.get(state).vitality.health.hp, 10000 - 2 * attack * 1.55 * 0.6);
    near(camouflaged.ref.get(state).vitality.health.hp, 10000 - attack * 1.55 * 0.5);
    assert.equal(hidden.ref.get(state).vitality.health.hp, 10000);
    assert.equal(distant.ref.get(state).vitality.health.hp, 10000);
    state = advanceTo(units.remove(state, caster.ref, { reason: "RETREAT" }), 215);
    assert.equal(resolveResistance(state, primary.ref.get(state)), 50);
});

test("a charge gained in the windup leaves the current attack normal and enhances the next attack", () => {
    const caster = ignition();
    const primary = artsTarget(caster.state, [3, 1]);
    const attack = resolveAttack(primary.state, caster.ref.get(primary.state));
    let state = step(primary.state, []);
    state = advanceTo(skills.modify(state, caster.ref, 6, true).state, 48);
    near(primary.ref.get(state).vitality.health.hp, 10000 - attack * 0.5);
    assert.equal(caster.ref.get(state).skill.activation, null);
    state = advanceTo(state, 80);
    near(primary.ref.get(state).vitality.health.hp, 10000 - attack * 0.5 - 2 * attack * 1.55 * 0.6);
});

test("module Y recovers one SP for each Ignition hit when the projectile arrives after the action", () => {
    const caster = ignition({ elite: 2, module: { id: "uniequip_003_amgoat", level: 1 } });
    const primary = artsTarget(caster.state, [3, 1], { taunt: 0, rank: "ELITE" });
    const drained = skills.modify(primary.state, caster.ref, -99, true).state;
    let state = advanceTo(skills.modify(drained, caster.ref, 6, true).state, 21);
    const shot = projectiles.ref(projectiles.all(state).find(() => true));
    state = advanceTo(projectiles.setMoveContribution(state, shot, { id: "freeze", group: null, value: 0 }), 38);
    assert.equal(caster.ref.get(state).skill.activation, null);
    assert.equal(primary.ref.get(state).vitality.health.hp, 10000);
    const sp = caster.ref.get(state).skill.sp.value;
    const attack = resolveAttack(state, caster.ref.get(state));
    state = advanceTo(projectiles.removeMoveContribution(state, shot, "freeze"), 47);
    near(primary.ref.get(state).vitality.health.hp, 10000 - 2 * attack * 1.55 * 0.6);
    near(caster.ref.get(state).skill.sp.value, sp + 2);
});

test("an in-flight Ignition still selects splash targets after retreat, using the launched attack without the end buff's source", () => {
    const caster = ignition({ elite: 2, module: { id: "uniequip_002_amgoat", level: 1 } });
    const primary = artsTarget(caster.state, [3, 1], { taunt: 1 });
    const drained = skills.modify(primary.state, caster.ref, -99, true).state;
    let state = skills.modify(drained, caster.ref, 6, true).state;
    const attack = resolveAttack(state, caster.ref.get(state));
    state = advanceTo(state, 21);
    assert.equal(state.battlefield.projectiles.size, 1);
    const live = advanceTo(state, 35);
    near(primary.ref.get(live).vitality.health.hp, 10000 - 2 * attack * 1.55 * 0.7);
    const late = artsTarget(units.remove(state, caster.ref, { reason: "RETREAT" }), [3, 2]);
    state = advanceTo(late.state, 35);
    near(primary.ref.get(state).vitality.health.hp, 10000 - attack * 1.55 * 0.6);
    near(late.ref.get(state).vitality.health.hp, 10000 - attack * 1.55 * 0.5);
});

test("a lost primary in Ignition's windup spends the charge without switching to a replacement target", () => {
    const caster = ignition();
    const primary = artsTarget(caster.state, [2, 1], { taunt: 1 });
    const backup = artsTarget(primary.state, [3, 1]);
    let state = step(skills.modify(backup.state, caster.ref, 6, true).state, []);
    state = advanceTo(units.remove(state, primary.ref, { reason: "DEATH", killer: null }), 40);
    assert.equal(caster.ref.get(state).skill.activation, null);
    assert.ok(caster.ref.get(state).skill.sp.value < 6);
    assert.equal(backup.ref.get(state).vitality.health.hp, 10000);
    assert.equal(state.battlefield.projectiles.size, 0);
});

test("Ignition preserves the resistance reduction group across redeployment of the same Card but not a different Card", () => {
    const config = resolve(ignitionProfile, tables);
    const definition = createCard(config);
    const initial = battle([], {
        deployment: { costCeiling: 99, dp: { initial: 99, min: 0, max: 99, recoveryInterval: null }, slot: { limit: null } },
        // An external mode permits redeployment before the previous debuff has expired.
        initialCards: [0, 1].map(() => ({
            definition: { ...definition, supply: { ...definition.supply, cooldown: 0 } },
            unitDefinition: create(config),
        })),
    });
    const [card, otherCard] = [...cards.all(initial)].map(cards.ref);
    const deploy = (state, sourceCard) => cards.deploy(state, { card: sourceCard, tilePosition: [1, 1], direction: "RIGHT", quote: null, restrictions: [] });
    const first = deploy(initial, card);
    assert.ok(first.value);
    const primary = artsTarget(first.state, [3, 1]);
    let state = advanceTo(skills.modify(primary.state, first.value, 12, true).state, 33);
    assert.equal(resolveResistance(state, primary.ref.get(state)), 40);
    state = advanceTo(state, 70);
    assert.equal(state.battlefield.projectiles.size, 1);
    const hpBeforeRetreat = primary.ref.get(state).vitality.health.hp;
    const next = deploy(retreat(state, first.value), card);
    assert.ok(next.value);
    assert.notEqual(next.value, first.value);
    assert.equal(first.value.get(next.state), undefined);
    state = advanceTo(skills.modify(next.state, next.value, 6, true).state, 81);
    assert.ok(primary.ref.get(state).vitality.health.hp < hpBeforeRetreat);
    assert.equal(resolveResistance(state, primary.ref.get(state)), 40);
    const hpBeforeNextHit = primary.ref.get(state).vitality.health.hp;
    const attack = resolveAttack(state, next.value.get(state));
    state = advanceTo(state, 103);
    near(primary.ref.get(state).vitality.health.hp, hpBeforeNextHit - 2 * attack * 1.55 * 0.6);
    assert.equal(resolveResistance(state, primary.ref.get(state)), 40);

    const other = deploy(retreat(state, next.value), otherCard);
    assert.ok(other.value);
    state = advanceTo(skills.modify(other.state, other.value, 6, true).state, 136);
    near(resolveResistance(state, primary.ref.get(state)), 32);
});

test("an early stop splashes the forced arrival position once for a live or lost trace target and elimination skips the hits", () => {
    for (const outcome of ["ACTIVE_TARGET", "LOST_TARGET", "ELIMINATED"]) {
        const caster = ignition();
        const primary = artsTarget(caster.state, [4, 1], { taunt: 1 });
        const nearProjectile = artsTarget(primary.state, [1, 0]);
        const nearTarget = artsTarget(nearProjectile.state, [4, 0]);
        let state = advanceTo(skills.modify(nearTarget.state, caster.ref, 6, true).state, 21);
        const projectile = projectiles.all(state).find(() => true);
        assert.ok(projectiles.hasEliminatable(projectile));
        const attack = resolveAttack(state, caster.ref.get(state));
        const splashDamage = attack * 1.55 * 0.5;
        if (outcome === "LOST_TARGET") {
            state = units.remove(state, primary.ref, { reason: "DEATH", killer: null });
        }
        const reason = outcome === "ELIMINATED" ? "ELIMINATED" : "EXPLICIT";
        state = projectiles.remove(state, projectiles.ref(projectile), reason);
        if (outcome !== "LOST_TARGET") {
            const primaryDamage = outcome === "ACTIVE_TARGET" ? 2 * attack * 1.55 * 0.6 : 0;
            near(primary.ref.get(state).vitality.health.hp, 10000 - primaryDamage);
        }
        const projectileSideDamage = outcome === "LOST_TARGET" ? splashDamage : 0;
        const targetSideDamage = outcome === "ACTIVE_TARGET" ? splashDamage : 0;
        near(nearProjectile.ref.get(state).vitality.health.hp, 10000 - projectileSideDamage);
        near(nearTarget.ref.get(state).vitality.health.hp, 10000 - targetSideDamage);
    }
});

const targetable = { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0), restrictions: [] };
const allyCaster = {
    id: "allyCaster", hooks: Hooks.empty(), side: { value: "ALLY" }, profession: { base: "CASTER", sub: "CORE_CASTER", extra: [] }, tags: { groups: [], filters: [] },
    offense: { attack: attribute(100) }, targetable, vitality: vitality(1000), presence: {},
    occupancy: { slot: "OCCUPANT" }, deployable: { retreatRestrictions: [], refund: null },
};
const groundCaster = { ...allyCaster, layer: { type: "GROUND" } };

function eyja(state, configuration, position = [1, 1]) {
    const parameters = resolve({ ...talentProfile, ...configuration }, tables);
    return placeOperator(state, create(parameters), position);
}
function receiver(state, tile, definition = groundCaster) {
    return spawn(state, definition, tile, { occupancy: { tile, direction: "RIGHT" } });
}
function enemy(state, position, rank, layer = "AIR") {
    const hitbox = { shape: { type: "CIRCLE", offset: [0, 0], radius: 1 } };
    if (layer === null) {
        return spawn(state, {
            id: "layerless-enemy", hooks: Hooks.empty(), targetable, vitality: vitality(1000), presence: {},
            side: { value: "ENEMY" }, rank: { value: rank }, tags: { groups: [], filters: [] }, hitbox,
        }, position);
    }
    return spawnTarget(state, position, { layer: { type: layer }, rank: { value: rank }, vitality: vitality(1000), hitbox });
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
    const layerless = receiver(source.state, [3, 0], allyCaster);
    const eligible = receiver(layerless.state, [2, 0]);
    const newlyProtected = install(eligible.state, eligible.ref, allyUntargetable, effect);
    let state = removeEffect(newlyProtected.state, protectedAlly.value);
    state = units.update(state, eligible.ref, disappear());
    state = advanceTo(state, state.tick + 31);
    assert.equal(attack(state, blocked.ref), 100);
    assert.equal(attack(state, layerless.ref), 100);
    assert.equal(attack(state, eligible.ref), 100 * 1.07);
});

test("the upgraded Flame Breath selects caster cards before Eyjafjalla deploys", () => {
    for (const [level, expectedAttack] of [[2, 118], [3, 122]]) {
        const parameters = resolve({ ...talentProfile, module: { id: moduleX, level } }, tables);
        const initial = battle([], {
            initialEffects: createRosterEffects(parameters),
            initialCards: [
                { definition: createCardDefinition(), unitDefinition: allyCaster },
                { definition: createCard(parameters), unitDefinition: create(parameters) },
            ],
            deployment: { costCeiling: 99, dp: { initial: 99, min: 0, max: 99, recoveryInterval: null }, slot: { limit: null } },
        });
        const withoutCard = receiver(initial, [0, 0]);
        const [card, sourceCard] = cards.all(withoutCard.state);
        const deployed = cards.deploy(withoutCard.state, { card: card.ref, tilePosition: [2, 0], direction: "RIGHT", quote: null, restrictions: [] });
        assert.equal(attack(deployed.state, withoutCard.ref), 100);
        assert.equal(attack(deployed.state, deployed.value), expectedAttack);
        const source = cards.deploy(deployed.state, { card: sourceCard.ref, tilePosition: [1, 1], direction: "RIGHT", quote: null, restrictions: [] });
        near(attack(source.state, source.value), parameters.attributes.attack * expectedAttack / 100);
    }
});

test("only X2 and X3 Flame Breath provide a roster effect", () => {
    for (const configuration of [
        { elite: 0, level: 1, skillIndex: 0, skillLevel: 1 },
        {},
        { module: { id: moduleX, level: 1 } },
        { module: moduleY },
    ]) {
        const parameters = resolve({ ...talentProfile, ...configuration }, tables);
        assert.deepEqual(createRosterEffects(parameters), []);
    }
});

test("upgraded Flame Breath does not grant the roster effect merely by spawning Eyjafjalla", () => {
    const initial = battle([], { initialCards: [{ definition: createCardDefinition(), unitDefinition: allyCaster }] });
    const source = eyja(initial, { module: { id: moduleX, level: 3 } });
    const [card] = cards.all(source.state);
    const deployed = cards.deploy(source.state, { card: card.ref, tilePosition: [2, 0], direction: "RIGHT", quote: null, restrictions: [] });
    assert.equal(attack(deployed.state, deployed.value), 100);
    assert.equal(attack(deployed.state, source.ref), source.ref.get(deployed.state).definition.offense.attack.default);
});

test("Wild Fire checks enemy grid positions once at deployment and draws SP before attack speed", () => {
    const parameters = resolve({ ...talentProfile, module: moduleY }, tables);
    const initial = parameters.skill.sp.initial;
    const setup = (x, layer, absent = false) => {
        const boss = enemy(battle([], { rngState: 7 }), [x, 1], "BOSS", layer);
        const protectedState = install(boss.state, boss.ref, invincible, { source: null, scopes: [], resistable: false, expiration: { type: "INFINITE" }, enabled: true }).state;
        return eyja(absent ? units.update(protectedState, boss.ref, disappear()) : protectedState, { module: moduleY });
    };
    const within = setup(4.49);
    assert.equal(within.ref.get(within.state).skill.sp.value, initial + 19);
    assert.equal(actions.resolveSpeed(within.ref.get(within.state)), 115);
    assert.equal(within.state.execution.rngState, 7);
    for (const { ref, state } of [setup(4.51), setup(4.49, null), setup(4.49, "AIR", true)]) {
        const sp = rng.int(7, 10, 20);
        const speed = rng.int(sp.state, 6, 16);
        assert.equal(ref.get(state).skill.sp.value, initial + sp.value);
        assert.equal(actions.resolveSpeed(ref.get(state)), 100 + speed.value);
        assert.equal(state.execution.rngState, speed.state);
    }
});
