// Contract: [Podenco](../../../../../docs/content/operators/supporter/decel-binder/podenco.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create } from "../../../../../dist/content/operators/supporter/decel-binder/podenco/unit.js";
import { resolve } from "../../../../../dist/content/operators/supporter/decel-binder/podenco/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { forHost, install } from "../../../../../dist/core/effect/index.js";
import { silence, sluggish } from "../../../../../dist/core/effects/abnormal/index.js";
import { camouflage } from "../../../../../dist/core/effects/visibility.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { appear, disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { battle } from "../../../../helpers/battle.js";
import { spawn } from "../../../../helpers/unit.js";
import { placeOperator, target, advanceUntil, advanceTo, near } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters as damageParameters } from "../../../../helpers/vitality.js";

const config = { elite: 2, level: 70, potential: 5, trust: 100, module: null, skillIndex: 1, skillLevel: 10 };
const moduleX = { id: "uniequip_002_podego", level: 3 };
const targetable = { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] };
function podenco(state = battle(), override = {}) {
    const parameters = resolve({ ...config, ...override }, tables);
    return { parameters, ...placeOperator(state, create(parameters), [2,1]) };
}
function enemy(state, position, layer = "GROUND", hooks = Hooks.empty()) {
    return target(state, position, { hooks, layer: { type: layer }, vitality: vitality(20000) });
}
function ally(state, position, profession = "SUPPORTER") {
    return spawn(state, {
        id: "ally", hooks: Hooks.empty(), side: { value: "ALLY" }, profession: { base: profession, sub: profession === "SUPPORTER" ? "DECEL_BINDER" : "CORE_CASTER", extra: [] }, tags: { groups: [], filters: [] },
        layer: { type: "GROUND" }, targetable, vitality: vitality(10000), offense: { attack: attribute(100) },
        hitbox: { shape: { type: "CIRCLE", offset: [0,0], radius: 0.1 } },
        action: { speed: attribute(100), interval: attribute(30), engagementAttack: null, definitions: [] },
    }, position);
}
function hasEffect(state, unit, definition) {
    return forHost(state, unit).some(effect => effect.lifecycle === "ACTIVE" && effect.definition === definition);
}
function activate(state, host) {
    state = skill.modify(state, host, 100, false).state;
    return step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host }]);
}
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const relocate = (state, target, position) => update(update(state, target, disappear()), target, appear(position));

test("Gardener applies existing and new supporters, not other professions", () => {
    const earlier = ally(battle(), [1, 1]);
    const host = podenco(earlier.state, { module: moduleX });
    const later = ally(host.state, [3, 1]);
    const caster = ally(later.state, [4, 1], "CASTER");
    let state = caster.state;
    assert.equal(resolveAttack(state, earlier.ref.get(state)), 111.00000000000001);
    assert.equal(resolveAttack(state, later.ref.get(state)), 111.00000000000001);
    assert.equal(resolveSpeed(later.ref.get(state)), 105);
    assert.equal(resolveAttack(state, caster.ref.get(state)), 100);
    state = remove(state, host.ref, { reason: "RETREAT" });
    assert.equal(resolveAttack(state, earlier.ref.get(state)), 100);
    assert.equal(resolveAttack(state, later.ref.get(state)), 100);
    assert.equal(resolveSpeed(later.ref.get(state)), 100);
});

test("S1 substitutes healing for attack and prefers lowest HP ratio", () => {
    const host = podenco(battle(), { skillIndex: 0 });
    const first = ally(host.state, [3, 1]);
    const second = ally(first.state, [2, 0]);
    const target = enemy(second.state, [3, 1]);
    let state = damage(target.state, { attackHit: null, source: target.ref, target: first.ref, parameters: damageParameters(2000) }).state;
    state = damage(state, { attackHit: null, source: target.ref, target: second.ref, parameters: damageParameters(4500) }).state;
    state = activate(state, host.ref);
    const attack = resolveAttack(state, host.ref.get(state));
    state = advanceUntil(state, current => hp(current, second.ref) > 5500, 100);
    assert.equal(hp(state, first.ref), 8000);
    near(hp(state, second.ref), 5500 + attack);
    assert.equal(hp(state, target.ref), 20000);
    assert.ok(!hasEffect(state, second.ref, sluggish));
});

test("S2 restores casting eligibility on completion while its cloud persists", () => {
    const host = podenco();
    const target = enemy(host.state, [3, 1]);
    let state = activate(target.state, host.ref);
    const first = host.ref.get(state).skill.activation.ref;
    state = advanceUntil(state, current => host.ref.get(current).skill.activation === null, 100);
    const cloudId = "projectile_chr_podego_s2";
    assert.equal(projectiles.all(state).filter(p => p.definition.id === cloudId).toArray().length, 1);

    state = activate(state, host.ref);
    const second = host.ref.get(state).skill.activation.ref;
    assert.notEqual(second, first);
    state = advanceUntil(state, current => host.ref.get(current).skill.activation === null, 100);
    assert.equal(projectiles.all(state).filter(p => p.definition.id === cloudId).toArray().length, 2);
});

test("S2 clouds target current area occupants, retain repeated hit clocks after withdrawal, and release control on exit or expiration", () => {
    const host = podenco();
    const target = enemy(host.state, [3, 1], "GROUND");
    const entrant = enemy(target.state, [7, 1], "AIR");
    let state = install(entrant.state, entrant.ref, camouflage, {
        source: null, scopes: [], resistable: false, durable: false, enabled: true, expiration: { type: "INFINITE" },
    }).state;
    state = activate(state, host.ref);
    state = advanceUntil(state, current => projectiles.all(current).some(p => p.definition.id === "projectile_chr_podego_s2"), 100);
    const power = resolveAttack(state, host.ref.get(state));
    state = remove(state, host.ref, { reason: "RETREAT" });
    state = advanceUntil(state, current => hp(current, target.ref) < 20000, 100);
    const pulse = power * host.parameters.skill.attackScale;
    const firstImpact = state.tick;
    near(hp(state, target.ref), 20000 - pulse);
    assert.ok(hasEffect(state, target.ref, silence));
    assert.ok(hasEffect(state, target.ref, sluggish));
    assert.equal(hp(state, entrant.ref), 20000);
    state = relocate(state, entrant.ref, [3.4, 1]);
    state = step(state, []);
    assert.ok(hasEffect(state, entrant.ref, silence));
    near(hp(state, entrant.ref), 20000 - pulse);
    state = relocate(state, target.ref, [7,1]);
    state = step(state, []);
    assert.ok(!hasEffect(state, target.ref, silence));
    assert.ok(!hasEffect(state, target.ref, sluggish));
    state = relocate(state, target.ref, [3,1]);
    state = step(state, []);
    assert.ok(hasEffect(state, target.ref, silence));
    near(hp(state, target.ref), 20000 - pulse);
    state = advanceTo(state, firstImpact + 29);
    near(hp(state, target.ref), 20000 - pulse);
    state = step(state, []);
    near(hp(state, target.ref), 20000 - 2 * pulse);
    state = advanceUntil(state, current => !projectiles.all(current).some(p => p.definition.id === "projectile_chr_podego_s2"), 200);
    assert.equal(state.tick, firstImpact + 180);
    near(hp(state, target.ref), 20000 - 6 * pulse);
    assert.ok(!hasEffect(state, target.ref, silence));
    assert.ok(!hasEffect(state, target.ref, sluggish));
    assert.ok(!hasEffect(state, entrant.ref, silence));
});
