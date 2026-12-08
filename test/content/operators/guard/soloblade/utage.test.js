// Contract: [Content](../../../../../docs/architecture/content.md), [Resource](../../../../../docs/architecture/resource.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { resolve } from "../../../../../dist/content/operators/guard/soloblade/utage/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/soloblade/utage/unit.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as targeting from "../../../../../dist/core/battle/targeting/index.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { shelter } from "../../../../../dist/core/effects/protection.js";
import { advanceActions } from "../../../../../dist/core/battle/step.js";
import { fixtureBattle, spawn } from "../../../../helpers/unit.js";
import { attribute, vitality as defineVitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { blockOnce, effectInitial } from "../../../../helpers/effect.js";

const tables = await loadTables();
const base = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_utage", level: 3 };
const build = (configuration = {}) => resolve({ ...base, ...configuration }, tables);
const setup = (configuration = {}) => spawn(fixtureBattle(), create(build(configuration)), [1, 0], {
    occupancy: { tile: [1, 0], direction: "RIGHT" }, facing: { direction: "RIGHT" },
});
function target(state, side = "ENEMY", position = [2, 0]) {
    return spawn(state, {
        id: "target", hooks: Hooks.empty(),
        side: { value: side }, profession: { base: "TRAP", sub: null, extra: [] }, tags: { groups: [], filters: [] },
        targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] },
        layer: { type: "GROUND" }, hitbox: { shape: { type: "CIRCLE", radius: 0.1, offset: [0, 0] } },
        vitality: defineVitality(10000),
        blockable: { volume: 1, restrictions: [] },
    }, position);
}
const hp = (state, host) => host.get(state).vitality.health.hp;
const hit = (state, target, power, type = "TRUE", source = null) => damage(state, { source, target, parameters: parameters(power, type) });
function tickEffects(state, through) {
    for (let tick = state.tick + 1; tick <= through; tick++) state = effects.advance({ ...state, tick });
    return state;
}
const approximate = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} != ${expected}`);

test("Utage retains her original berserk while selecting module protection and cold blood", () => {
    for (const [elite, level, skillLevel, heal, maxBonus, minHpRatio] of [
        [0, 45, 4, 30, 50, 0.5], [1, 60, 7, 50, 75, 0.4], [2, 70, 10, 70, 100, 0.3],
    ]) {
        const resolved = build({ elite, level, skillLevel });
        assert.equal(resolved.heal, heal);
        assert.deepEqual(resolved.berserk, { maxBonus, minHpRatio });
    }
    for (const level of [1, 2, 3]) {
        const resolved = build({ module: { ...moduleX, level } });
        assert.deepEqual(resolved.berserk, { maxBonus: 100, minHpRatio: 0.3 });
        assert.deepEqual(resolved.shelter, { threshold: 0.5, ratio: 0.25 });
        assert.equal(resolved.coldBlood?.attack ?? null, [null, 0.03, 0.04][level - 1]);
    }
    assert.throws(() => build({ elite: 0, level: 45, skillLevel: 4, skillIndex: 1 }));
    assert.throws(() => build({ level: 39, module: moduleX }));
    assert.throws(() => build({ trust: 0, module: moduleX }));
});

test("Utage S2 applies a single deployment LOSS then uses Arts until the timed bonus ends", () => {
    const configuration = { skillIndex: 1 };
    const resolved = build(configuration);
    const { state: initial, ref: host } = setup(configuration);
    assert.equal(hp(initial, host), resolved.attributes.maxHp / 2);
    approximate(resolveAttack(initial, host.get(initial)), resolved.attributes.attack * 2.1);
    assert.equal(host.get(initial).skill.activation.duration.endsAtTick, 480);
    assert.equal(initial.events.filter(event => event.type === "DAMAGE" && event.targetUnitId === host.id).length, 1);
    let state = tickEffects(initial, 8);
    approximate(actions.resolveSpeed(host.get(state)), 100 + 100 * 0.5 / 0.7);
    const enemy = target(state);
    state = enemy.state;
    for (let tick = state.tick; tick <= 35; tick++) state = advanceActions({ ...state, tick });
    const first = state.events.find(event => event.type === "DAMAGE" && event.targetUnitId === enemy.ref.id);
    assert.equal(first.damageType, "ARTS");
    approximate(first.amount, resolved.attributes.attack * 2.1);
    state = skills.advance({ ...state, tick: 480 }, host);
    assert.equal(resolveAttack(state, host.get(state)), resolved.attributes.attack);
    for (let tick = 480; tick <= 530; tick++) state = advanceActions({ ...state, tick });
    assert.equal(state.events.filter(event => event.type === "DAMAGE" && event.targetUnitId === enemy.ref.id).at(-1).damageType, "PHYSICAL");
    assert.equal(host.get(state).skill.activation, null);
    assert.equal(skills.activate(state, skills.ref(host.get(state).skill), null).value, null);
});

test("weapon trait heals during damage output even when the target subsequently blocks, and excludes friendly targets", () => {
    const { state: initial, ref: host } = setup();
    const full = hp(initial, host);
    let state = hit(initial, host, 500).state;
    assert.equal(targeting.healing(host.get(state))(state)(host.get(state)), false);
    const enemy = target(state);
    const shielded = effects.install(enemy.state, enemy.ref, blockOnce(), effectInitial);
    const blocked = hit(shielded.state, enemy.ref, 100, "PHYSICAL", host);
    assert.equal(blocked.value.received.reason, "BLOCKED");
    assert.equal(hp(blocked.state, enemy.ref), 10000);
    assert.equal(hp(blocked.state, host), full - 500 + 70);
    const ally = target(blocked.state, "ALLY");
    state = hit(ally.state, ally.ref, 100, "PHYSICAL", host).state;
    assert.equal(hp(state, host), full - 500 + 70);
});

test("S1 interrupts attacking, sets zero blocker capacity, triples DEF, and regenerates 10% maximum HP per second", () => {
    const { state: initial, ref: host } = setup();
    const full = hp(initial, host);
    const defense = vitality.resolveDefense(initial, host.get(initial));
    const enemy = target(hit(initial, host, full / 2).state, "ENEMY", [1.5, 0]);
    let state = blocking.search(enemy.state, host);
    assert.equal(blocking.blockerOf(state, enemy.ref), host);
    state = advanceActions(state);
    assert.ok(actions.hasExecution(state, host, null));
    state = skills.modify(state, host, 5, false).state;
    state = skills.activate(state, skills.ref(host.get(state).skill), null).state;
    assert.equal(actions.hasExecution(state, host, null), false);
    assert.equal(resolveCapacity(host.get(state).definition.blocker, host.get(state).blocker), 0);
    assert.equal(blocking.blockerOf(state, enemy.ref), undefined);
    assert.equal(vitality.resolveDefense(state, host.get(state)), defense * 3);
    for (let tick = 1; tick <= 30; tick++) {
        state = vitality.advance({ ...state, tick }, host);
        state = advanceActions(state);
    }
    approximate(hp(state, host), full * 0.6);
    assert.equal(hp(state, enemy.ref), 10000);
    state = skills.advance({ ...state, tick: 240 }, host);
    assert.equal(resolveCapacity(host.get(state).definition.blocker, host.get(state).blocker), 1);
    assert.equal(vitality.resolveDefense(state, host.get(state)), defense);
    assert.equal(vitality.resolveRecoverySpeed(state, host.get(state)), 0);
    for (let tick = 240; tick <= 280; tick++) state = advanceActions({ ...state, tick });
    assert.ok(hp(state, enemy.ref) < 10000);
});

test("module independently samples strict below-half HP, creates/removes shelter, and allows another shelter to compete", () => {
    const { state: initial, ref: host } = setup({ module: moduleX });
    const full = hp(initial, host);
    const attack = resolveAttack(initial, host.get(initial));
    const defense = vitality.resolveDefense(initial, host.get(initial));
    const other = effects.install(initial, host, shelter(0.1), effectInitial);
    let state = hit(other.state, host, full / 2).state;
    state = tickEffects(state, 1);
    assert.equal(resolveAttack(state, host.get(state)), attack);
    const wounded = hit(state, host, 100, "ARTS");
    assert.equal(wounded.value.application.hpLoss, 90);
    state = tickEffects(wounded.state, 2);
    approximate(resolveAttack(state, host.get(state)), attack * 1.04);
    approximate(vitality.resolveDefense(state, host.get(state)), defense * 1.04);
    assert.equal(hit(state, host, 100, "ARTS").value.application.hpLoss, 75);
    state = vitality.increaseHp(state, host, 200).state;
    state = tickEffects(state, 3);
    assert.equal(resolveAttack(state, host.get(state)), attack);
    assert.equal(vitality.resolveDefense(state, host.get(state)), defense);
    assert.equal(hit(state, host, 100, "ARTS").value.application.hpLoss, 90);
});
