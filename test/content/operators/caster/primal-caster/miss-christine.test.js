// Contract: [Miss.Christine](../../../../../docs/content/operators/caster/primal-caster/miss-christine.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/caster/primal-caster/miss-christine/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/primal-caster/miss-christine/unit.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { palsying } from "../../../../../dist/core/effects/abnormal/index.js";
import { applyParalysis, createParalysisEffect } from "../../../../../dist/core/effects/abnormal/paralysis.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { elemental, attribute, vitality } from "../../../../helpers/attribute.js";
import { advanceTo, advanceUntil, chargeAndActivate, near, placeOperator, target } from "../../../../helpers/scenario.js";

const profile = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_christ", level: 3 };

function setup(overrides = {}) {
    const parameters = resolve({ ...profile, ...overrides }, tables);
    return { ...placeOperator(battle(), create(parameters), [2, 1]), parameters };
}

function installPalsying(state, victim) {
    return effects.install(state, victim, palsying, {
        source: null, scopes: [], enabled: true, resistable: false, durable: false,
        expiration: { type: "DEADLINE", tick: state.tick + 15 },
    });
}

const hits = state => state.events.filter(event => event.type === "DAMAGE");

test("T1 responds immediately to effective palsying in range and removes the listener after leaving", () => {
    const { state: initial, parameters } = setup();
    const victim = target(initial, [4, 1]);
    let state = advanceTo(victim.state, victim.state.tick + 1);
    const started = installPalsying(state, victim.ref);
    state = started.state;
    assert.deepEqual(hits(state).map(hit => hit.damageType), ["ELEMENTAL"]);
    near(hits(state)[0].amount, parameters.attributes.attack * parameters.talent);

    state = effects.remove(state, started.value);
    state = update(state, victim.ref, appear([7, 1]));
    state = advanceTo(state, state.tick + 1);
    state = installPalsying(state, victim.ref).state;
    assert.deepEqual(hits(state), []);
});

test("PRI-X's hidden talent increases outgoing attack multiplier during unconsumed paralysis", () => {
    const { state: initial, ref: host, parameters } = setup({ module: moduleX });
    const victim = target(initial, [4, 1], {
        action: {
            engagementAttack: null,
            speed: attribute(100, 1),
            interval: attribute(30, 0),
            definitions: [],
        },
    });
    const request = damage.createRequest({
        attackHit: null,
        source: host, target: victim.ref, applyWay: "RANGED",
        parameters: { type: "ARTS", attack: { power: parameters.attributes.attack } },
    });
    const ordinary = damage.calculateDamage(victim.state, request, null).value.output.amount;
    const state = applyParalysis(victim.state, victim.ref, createParalysisEffect(3));
    const boosted = damage.calculateDamage(state, request, null).value.output.amount;
    near(boosted, ordinary * parameters.palsyingBonus);
});

test("S1's attack mode hits both distinct targets and attaches neural injury to the arts damage", () => {
    const { state: initial, ref: host, parameters } = setup();
    const targetDefinition = { elemental: elemental(enemyBursts), vitality: vitality(10000, { resistance: attribute(50, 0, 100) }) };
    const primary = target(initial, [4, 1], targetDefinition);
    const second = target(primary.state, [4, 2], targetDefinition);
    let state = chargeAndActivate(second.state, host, parameters.skill.cost).state;
    state = advanceUntil(state, current => primary.ref.get(current).elemental.ep.NEURAL < 1000 && second.ref.get(current).elemental.ep.NEURAL < 1000, 80);
    const arts = parameters.attributes.attack * (1 + parameters.skill.attack) * 0.5;
    for (const enemy of [primary.ref, second.ref]) {
        near(enemy.get(state).vitality.health.hp, 10000 - arts);
        near(enemy.get(state).elemental.ep.NEURAL, 1000 - arts * parameters.skill.epRatio);
    }
});

test("S2 leaves a field on the selected root tile and occupies the caster until its termination and recovery", () => {
    const { state: initial, ref: host, parameters } = setup({ skillIndex: 1 });
    const original = target(initial, [4.6, 1]);
    let state = chargeAndActivate(original.state, host, parameters.skill.cost).state;
    state = advanceUntil(state, current => projectiles.all(current).some(shot => shot.definition.id === "projectile_chr_christ_s2"), 30);
    state = update(state, original.ref, appear([7, 1]));
    const arrival = target(state, [5, 1.5], { layer: { type: "AIR" }, elemental: elemental(enemyBursts) });
    const injury = { source: null, target: arrival.ref, attackType: "NONE", applyWay: "NONE", nature: "DAMAGE", parameters: { type: "NEURAL", power: 1000 } };
    state = ep.applyDamage(injury, ep.calculateDamage(arrival.state, injury, null), null).state;
    const firstPulse = advanceUntil(state, current => hits(current).length > 0, 60);
    assert.deepEqual(hits(firstPulse).map(hit => [hit.targetUnitId, hit.damageType]), [
        [arrival.ref.id, "ELEMENTAL"], [arrival.ref.id, "ARTS"],
    ]);
    near(hits(firstPulse)[0].amount, parameters.attributes.attack * parameters.skill.neuralScale);
    near(hits(firstPulse)[1].amount, parameters.attributes.attack * parameters.skill.scale);

    const finalFieldTick = firstPulse.tick + parameters.skill.lingerTicks;
    state = advanceTo(firstPulse, finalFieldTick);
    assert.ok(!projectiles.all(state).some(shot => shot.definition.id === "projectile_chr_christ_s2"));
    assert.notEqual(host.get(state).skill.activation, null);
    state = advanceTo(state, finalFieldTick + 5);
    assert.equal(host.get(state).skill.activation, null);
});
