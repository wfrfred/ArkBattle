// Contract: [operator content](../../../../../docs/architecture/content.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { spawn } from "../../../../helpers/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { tables } from "../../../../helpers/operator.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as units from "../../../../../dist/core/unit/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveResistance } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { camouflage, invisible } from "../../../../../dist/core/effects/visibility.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { create, createCard } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/unit.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { resolve } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/parameters.js";

const profile = { elite: 1, level: 60, skillIndex: 1, skillLevel: 7, potential: 1, trust: 0, module: null };
function setup(configuration = {}) {
    const def = create(resolve({ ...profile, ...configuration }, tables));
    return spawn(battle(), def, [1, 1], { occupancy: { tile: [1, 1], direction: "RIGHT" }, facing: { direction: "RIGHT" } });
}
function enemy(state, position, taunt = 0, rank = "NORMAL") {
    return spawn(state, {
        id: "target", hooks: Hooks.empty(),
        side: { value: "ENEMY" }, rank: { value: rank }, tags: { groups: [], filters: [] },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(taunt), restrictions: [] },
        layer: { type: "GROUND" }, vitality: vitality(10000, { resistance: attribute(50, 0, 100) }),
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
    }, position);
}
function until(state, tick) {
    while (state.tick < tick) state = step(state, []);
    return state;
}
function close(actual, expected) { assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} != ${expected}`); }
function conceal(state, target, effect) {
    return install(state, target, effect, { source: null, scopes: [], resistable: false, expiration: { type: "INFINITE" }, enabled: true }).state;
}

test("Ignition stores charges without a target and applies resistance reduction only to the primary before its two hits", () => {
    const caster = setup();
    let state = until(modify(caster.state, caster.ref, 12, true).state, 5);
    assert.equal(caster.ref.get(state).skill.activation, null);
    assert.equal(caster.ref.get(state).skill.sp.value, 12);
    const primary = enemy(state, [3, 1], 1);
    const camouflaged = enemy(primary.state, [3, 2]);
    const hidden = enemy(camouflaged.state, [3, 0]);
    const distant = enemy(hidden.state, [5, 1]);
    state = conceal(conceal(distant.state, camouflaged.ref, camouflage), hidden.ref, invisible);
    const attack = resolveAttack(state, caster.ref.get(state));
    state = step(state, []);
    assert.equal(caster.ref.get(state).skill.sp.value, 6);
    state = until(state, 26);
    assert.equal(primary.ref.get(state).vitality.health.hp, 10000);
    assert.equal(state.battlefield.projectiles.size, 1);
    // The saved primary may become invisible in flight. The explosion still checks secondary candidates.
    state = until(conceal(state, primary.ref, invisible), 40);
    assert.equal(resolveResistance(state, primary.ref.get(state)), 40);
    assert.equal(resolveResistance(state, camouflaged.ref.get(state)), 50);
    close(primary.ref.get(state).vitality.health.hp, 10000 - 2 * attack * 1.55 * 0.6);
    close(camouflaged.ref.get(state).vitality.health.hp, 10000 - attack * 1.55 * 0.5);
    assert.equal(hidden.ref.get(state).vitality.health.hp, 10000);
    assert.equal(distant.ref.get(state).vitality.health.hp, 10000);
    state = until(units.remove(state, caster.ref, { reason: "RETREAT" }), 215);
    assert.equal(resolveResistance(state, primary.ref.get(state)), 50);
});

test("a charge gained in the windup leaves the current attack normal and enhances the next attack", () => {
    const caster = setup();
    const primary = enemy(caster.state, [3, 1]);
    const attack = resolveAttack(primary.state, caster.ref.get(primary.state));
    let state = step(primary.state, []);
    state = until(modify(state, caster.ref, 6, true).state, 48);
    close(primary.ref.get(state).vitality.health.hp, 10000 - attack * 0.5);
    assert.equal(caster.ref.get(state).skill.activation, null);
    state = until(state, 80);
    close(primary.ref.get(state).vitality.health.hp, 10000 - attack * 0.5 - 2 * attack * 1.55 * 0.6);
});

test("module Y recovers one SP for each Ignition hit when the projectile arrives after the action", () => {
    const caster = setup({ elite: 2, module: { id: "uniequip_003_amgoat", level: 1 } });
    const primary = enemy(caster.state, [3, 1], 0, "ELITE");
    const drained = modify(primary.state, caster.ref, -99, true).state;
    let state = until(modify(drained, caster.ref, 6, true).state, 21);
    const shot = projectiles.ref(projectiles.all(state).find(() => true));
    state = until(projectiles.setMoveContribution(state, shot, { id: "freeze", group: null, value: 0 }), 38);
    assert.equal(caster.ref.get(state).skill.activation, null);
    assert.equal(primary.ref.get(state).vitality.health.hp, 10000);
    const sp = caster.ref.get(state).skill.sp.value;
    const attack = resolveAttack(state, caster.ref.get(state));
    state = until(projectiles.removeMoveContribution(state, shot, "freeze"), 47);
    close(primary.ref.get(state).vitality.health.hp, 10000 - 2 * attack * 1.55 * 0.6);
    close(caster.ref.get(state).skill.sp.value, sp + 2);
});

test("an in-flight Ignition still selects splash targets after retreat, using the launched attack without the end buff's source", () => {
    const caster = setup({ elite: 2, module: { id: "uniequip_002_amgoat", level: 1 } });
    const primary = enemy(caster.state, [3, 1], 1);
    const drained = modify(primary.state, caster.ref, -99, true).state;
    let state = modify(drained, caster.ref, 6, true).state;
    const attack = resolveAttack(state, caster.ref.get(state));
    state = until(state, 21);
    assert.equal(state.battlefield.projectiles.size, 1);
    const live = until(state, 35);
    close(primary.ref.get(live).vitality.health.hp, 10000 - 2 * attack * 1.55 * 0.7);
    const late = enemy(units.remove(state, caster.ref, { reason: "RETREAT" }), [3, 2]);
    state = until(late.state, 35);
    close(primary.ref.get(state).vitality.health.hp, 10000 - attack * 1.55 * 0.6);
    close(late.ref.get(state).vitality.health.hp, 10000 - attack * 1.55 * 0.5);
});

test("a lost primary in Ignition's windup spends the charge without switching to a replacement target", () => {
    const caster = setup();
    const primary = enemy(caster.state, [2, 1], 1);
    const backup = enemy(primary.state, [3, 1]);
    let state = step(modify(backup.state, caster.ref, 6, true).state, []);
    state = until(units.remove(state, primary.ref, { reason: "DEATH", killer: null }), 40);
    assert.equal(caster.ref.get(state).skill.activation, null);
    assert.ok(caster.ref.get(state).skill.sp.value < 6);
    assert.equal(backup.ref.get(state).vitality.health.hp, 10000);
    assert.equal(state.battlefield.projectiles.size, 0);
});

test("Ignition preserves the resistance reduction group across redeployment of the same Card but not a different Card", () => {
    const config = resolve(profile, tables);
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
    const primary = enemy(first.state, [3, 1]);
    let state = until(modify(primary.state, first.value, 12, true).state, 33);
    assert.equal(resolveResistance(state, primary.ref.get(state)), 40);
    state = until(state, 70);
    assert.equal(state.battlefield.projectiles.size, 1);
    const hpBeforeRetreat = primary.ref.get(state).vitality.health.hp;
    const next = deploy(retreat(state, first.value), card);
    assert.ok(next.value);
    assert.notEqual(next.value, first.value);
    assert.equal(first.value.get(next.state), undefined);
    state = until(modify(next.state, next.value, 6, true).state, 81);
    assert.ok(primary.ref.get(state).vitality.health.hp < hpBeforeRetreat);
    assert.equal(resolveResistance(state, primary.ref.get(state)), 40);
    const hpBeforeNextHit = primary.ref.get(state).vitality.health.hp;
    const attack = resolveAttack(state, next.value.get(state));
    state = until(state, 103);
    close(primary.ref.get(state).vitality.health.hp, hpBeforeNextHit - 2 * attack * 1.55 * 0.6);
    assert.equal(resolveResistance(state, primary.ref.get(state)), 40);

    const other = deploy(retreat(state, next.value), otherCard);
    assert.ok(other.value);
    state = until(modify(other.state, other.value, 6, true).state, 136);
    close(resolveResistance(state, primary.ref.get(state)), 32);
});

test("an early stop splashes the forced arrival position once for a live or lost trace target and elimination skips the hits", () => {
    for (const outcome of ["ACTIVE_TARGET", "LOST_TARGET", "ELIMINATED"]) {
        const caster = setup();
        const primary = enemy(caster.state, [4, 1], 1);
        const nearProjectile = enemy(primary.state, [1, 0]);
        const nearTarget = enemy(nearProjectile.state, [4, 0]);
        let state = until(modify(nearTarget.state, caster.ref, 6, true).state, 21);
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
            close(primary.ref.get(state).vitality.health.hp, 10000 - primaryDamage);
        }
        const projectileSideDamage = outcome === "LOST_TARGET" ? splashDamage : 0;
        const targetSideDamage = outcome === "ACTIVE_TARGET" ? splashDamage : 0;
        close(nearProjectile.ref.get(state).vitality.health.hp, 10000 - projectileSideDamage);
        close(nearTarget.ref.get(state).vitality.health.hp, 10000 - targetSideDamage);
    }
});
