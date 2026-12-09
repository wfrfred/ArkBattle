// Contract: [elemental](../../../docs/architecture/elemental.md#2-burst-effect-与标准规则).
import { attribute as defineAttribute, vitality as defineVitality, elemental as defineElemental } from "../../helpers/attribute.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle as createBattle, get as getUnit } from "../../helpers/battle.js";
import { Hooks } from "../../../dist/core/hook.js";
import { update as applyUnitChanges } from "../../../dist/core/unit/operations.js";
import * as unitQueries from "../../../dist/core/unit/index.js";
import { resolveDefense } from "../../../dist/core/unit/capability/vitality/index.js";
import { selectDamage } from "../../helpers/targeting.js";
import * as effects from "../../../dist/core/effect/index.js";
import { step as stepBattle } from "../../../dist/core/battle/index.js";
import { create as createAttack, roundHit } from "../../../dist/content/common/actions/attack.js";
import { actionCapability } from "../../helpers/actions.js";
import { ref as unitRef } from "../../../dist/core/unit/index.js";
import { ref as skillRef, definition as createSkillDefinition } from "../../helpers/skill.js";
import { activate as activateSkill, advance as advanceSkill, finish as finishSkill } from "../../../dist/core/unit/capability/skill/index.js";
import { recover } from "../../../dist/core/unit/capability/skill/sp.js";
import { resolveAttack } from "../../../dist/core/unit/capability/offense/index.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import * as elemental from "../../../dist/core/unit/capability/elemental/index.js";
import { elementValues, setContribution } from "../../../dist/core/unit/capability/elemental/index.js";
import { weaken } from "../../../dist/core/effects/attribute.js";
import { allyBursts, enemyBursts, necrosis } from "../../../dist/core/effects/elemental/index.js";
import { stun, silenceable, isSilenced, paralysisExemptAction } from "../../../dist/core/effects/abnormal/index.js";
import * as epDamage from "../../../dist/core/battle/resource/ep/damage/index.js";
import * as hpDecrease from "../../../dist/core/battle/resource/hp/decrease.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import { dispatchReleased } from "../../../dist/core/unit/capability/action/release.js";
import { resolveSpeed } from "../../../dist/core/unit/capability/action/timing.js";
import { damage, parameters } from "../../helpers/vitality.js";
import { effectInitial } from "../../helpers/effect.js";

const range = [{ type: 'CIRCLE', offset: [0, 0], radius: 20 }];
const hit = { type: 'CIRCLE', offset: [0, 0], radius: 0.1 };
const select = selectDamage(range);
function output(work, source, self) {
  return damage(work, { attackHit: roundHit(self.state.round), source, target: self.state.round.targets[0], applyWay: 'MELEE', parameters: parameters(1, 'TRUE') }).state;
}
function action(interval = 1) {
  return createAttack({ id: 'normal-attack', normalAttack: true, hitType: null, applyWay: 'MELEE', period: { type: "FIXED", ticks: interval }, timing: { type: 'FIXED', durationTicks: 0, triggers: [{ type: 'RELEASE', offsetTicks: 0 }] }, select, output });
}
function definition(preset = 'ALLY', overrides = {}) {
  return { hooks: Hooks.empty(), id: `element-${preset}`,
    vitality: defineVitality(100000, { defense: defineAttribute(500), resistance: defineAttribute(50, 0, 100) }),
    offense: { attack: defineAttribute(100) },
    elemental: defineElemental(preset === "ALLY" ? allyBursts : enemyBursts), ...overrides };
}

function receiverBattle(preset = 'ALLY', overrides = {}) {
  return createBattle([{ hooks: Hooks.empty(), initial: {}, position: [1, 0], definition: definition(preset, overrides) }]);
}
function element(work, type, tick = work.tick, power = 1000) {
  const request = { target: unitRef(getUnit(work, 0)), source: null, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", parameters: { type, power } };
  return epDamage.applyDamage(request, epDamage.calculateDamage({ ...work, tick }, request, null), null);
}
function advance(work, tick) {
  for (let next = work.tick + 1; next <= tick; next++) {
    work = effects.advance({ ...work, tick: next });
    work = elemental.advance(work, unitRef(getUnit(work, 0)));
  }
  return work;
}
function defense(work) {
  const unit = getUnit(work, 0);
  return resolveDefense(work, unit);
}
function power(work) {
  return resolveAttack(work, getUnit(work, 0));
}
function near(actual, expected) { assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`); }

test('elemental execution: erosion defense loss survives recovery and stacks on the next burst for both presets', () => {
  for (const [preset, duration, reduction, secondHpLoss] of [['ALLY', 300, 100, 500], ['ENEMY', 240, 120, 5000]]) {
    let firstState = receiverBattle(preset);
    firstState = element(firstState, 'EROSION').state;
    firstState = advance(firstState, duration);
    assert.equal(defense(firstState), 500 - reduction);
    assert.equal(getUnit(firstState, 0).elemental.recovery, null);
    const recoveredHp = getUnit(firstState, 0).vitality.health.hp;
    firstState = element(firstState, 'EROSION', duration).state;
    assert.equal(defense(firstState), 500 - 2 * reduction);
    assert.equal(recoveredHp - getUnit(firstState, 0).vitality.health.hp, secondHpLoss);
    firstState = effects.clear(firstState, unitRef(getUnit(firstState, 0)));
    assert.equal(defense(firstState), preset === 'ENEMY' ? 500 - 2 * reduction : 500);
  }
});

test('elemental execution: ally necrosis settles fifteen magical pulses, drains SP and blocks recovery and activation until recovery ends', () => {
  const skill = createSkillDefinition({
    id: 'necrosis-sp',
    sp: { initial: 20, capacity: 30, recovery: { type: 'TIME' }, recoverySpeed: defineAttribute(1), recoveryMultiplier: defineAttribute(1) },
    activation: { trigger: 'MANUAL', startup: null, ignoreRestrictions: [], requirement: 1, cost: 1, initialize: () => ({ state: {}, duration: { type: 'TIME', durationTicks: 30 } }) },
  });
  let work = receiverBattle('ALLY', { skill: { definition: skill } });
  const host = unitRef(getUnit(work, 0));
  const talent = effects.install(work, host, silenceable({ id: "talent", group: null, initialize: () => ({}) }), effectInitial);
  work = talent.state;
  work = element(work, 'NECROSIS').state;
  assert.equal(isSilenced(work, host), false);
  assert.equal(talent.value.get(work).lifecycle, "ACTIVE");
  assert.equal(getUnit(work, 0).vitality.health.hp, 100000);
  assert.equal(activateSkill(work, skillRef(getUnit(work, 0)), null).value, null);
  work = recover(work, unitRef(getUnit(work, 0)), 'TIME', 3).state;
  assert.equal(getUnit(work, 0).skill.sp.value, 20);
  work = advance(work, 30);
  assert.equal(getUnit(work, 0).vitality.health.hp, 99950);
  assert.equal(getUnit(work, 0).skill.sp.value, 19);
  work = advanceSkill(work, unitRef(getUnit(work, 0)));
  assert.equal(getUnit(work, 0).skill.sp.value, 19);
  work = advance(work, 450);
  assert.equal(getUnit(work, 0).vitality.health.hp, 99250);
  assert.equal(getUnit(work, 0).skill.sp.value, 5);
  work = recover(work, unitRef(getUnit(work, 0)), 'TIME', 3).state;
  assert.equal(getUnit(work, 0).skill.sp.value, 8);
  assert.notEqual(activateSkill(work, skillRef(getUnit(work, 0)), null).value, null);
});

test('elemental execution: necrosis root lifetime follows recovery speed but periodic damage and fading attack loss follow world Ticks', () => {
  let work = element(receiverBattle('ENEMY'), 'NECROSIS').state;
  assert.equal(power(work), 50);
  work = advance(work, 150);
  near(power(work), 100 * (1 - 0.5 * 10 / 15));
  assert.equal(getUnit(work, 0).vitality.health.hp, 96000);

  const speed = value => setContribution('burstRecoverySpeed', {
    group: null,
    id: 'burst-speed', value: [modifier({ finalScaler: value })],
  });
  work = applyUnitChanges(work, unitRef(getUnit(work, 0)), speed(0));
  work = advance(work, 210);
  assert.equal(getUnit(work, 0).vitality.health.hp, 94400);
  near(power(work), 100 * (1 - 0.5 * 8 / 15));
  work = applyUnitChanges(work, unitRef(getUnit(work, 0)), speed(2));
  work = advance(work, 285);
  near(power(work), 100 * (1 - 0.5 * 6 / 15));
  assert.equal(getUnit(work, 0).vitality.health.hp, 92800);
  work = advance(work, 360);
  assert.equal(power(work), 100);
  assert.equal(getUnit(work, 0).vitality.health.hp, 90400);
  const damage = work.events.filter(event => event.type === 'DAMAGE');
  assert.equal(damage.length, 12);
  assert.equal(damage.every(event => event.amount === 800 && event.damageType === 'ELEMENTAL'), true);
  assert.equal(getUnit(work, 0).elemental.recovery, null);

  // Slow recovery prolongs the root's damage window, but not the independent attack reduction.
  work = element(receiverBattle('ENEMY'), 'NECROSIS').state;
  work = applyUnitChanges(work, unitRef(getUnit(work, 0)), speed(0.5));
  work = advance(work, 420);
  near(power(work), 100 * (1 - 0.5 / 15));
  work = advance(work, 450);
  assert.equal(power(work), 100);
  assert.equal(getUnit(work, 0).vitality.health.hp, 88000);
  assert.ok(getUnit(work, 0).elemental.recovery);
  work = advance(work, 900);
  assert.equal(getUnit(work, 0).vitality.health.hp, 76000);
  assert.equal(getUnit(work, 0).elemental.recovery, null);

  const started = element(receiverBattle('ENEMY'), 'NECROSIS');
  const ended = effects.remove(advance(started.state, 29), started.value.application.burst, "CANCELLED");
  assert.equal(getUnit(ended, 0).vitality.health.hp, 100000);
  assert.equal(power(ended), 100);
  assert.deepEqual(getUnit(ended, 0).elemental.ep, elementValues(1000 * 29 / 450));
  assert.ok(getUnit(ended, 0).elemental.recovery);
});

test('necrosis removes attack reduction at a non-second boundary but continues damage pulses', () => {
  const burst = necrosis.createAttackReduction({
    durationTicks: 90, damagePerSecond: 10,
    attackReductionRatio: 0.5, attackReductionDurationTicks: 45,
  });
  const started = element(receiverBattle('ENEMY', {
    elemental: defineElemental({ ...enemyBursts, NECROSIS: burst }),
  }), 'NECROSIS');
  const other = effects.install(started.state, started.value.application.burst.host, weaken(0.25), effectInitial);
  let work = other.state;
  assert.equal(power(work), 50);
  work = advance(work, 30);
  assert.equal(power(work), 75);
  work = effects.remove(work, other.value);
  near(power(work), 100 * (1 - 0.5 * (1 - 30 / 45)));
  work = advance(work, 44);
  near(power(work), 100 * (1 - 0.5 * (1 - 30 / 45)));
  work = advance(work, 45);
  assert.equal(power(work), 100);
  assert.equal(getUnit(work, 0).vitality.health.hp, 99990);
  work = advance(work, 90);
  assert.equal(power(work), 100);
  assert.equal(getUnit(work, 0).vitality.health.hp, 99970);
});

test('necrosis does not update attack reduction after a lethal damage pulse', () => {
  const initial = receiverBattle('ENEMY', { vitality: defineVitality(100) });
  const host = unitRef(getUnit(initial, 0));
  const accepted = element(initial, 'NECROSIS');
  const root = accepted.value.application.burst;
  const beforePulse = advance(accepted.state, 29);
  assert.equal(power(beforePulse), 50);
  const ended = effects.advance({ ...beforePulse, tick: 30 });
  assert.equal(host.get(ended), undefined);
  assert.equal(root.get(ended), undefined);
});

function battle(preset, type) {
  const casterAttack = createAttack({
    id: 'normal-attack', normalAttack: true, hitType: null, applyWay: 'MELEE', period: { type: "FIXED", ticks: 10000 },
    timing: { type: 'FIXED', durationTicks: 0, triggers: [{ type: 'RELEASE', offsetTicks: 0 }] }, select,
    output(work, source, self) {
      const request = { source, target: self.state.round.targets[0], attackType: 'ADDITION', applyWay: 'MELEE', nature: 'DAMAGE', parameters: { type, power: 1000 } };
      work = epDamage.applyDamage(request, epDamage.calculateDamage(work, request, null), null).state;
      return output(work, source, self);
    },
  });
  const actor = (side, attack) => ({
    id: side, hooks: Hooks.empty(), vitality: defineVitality(100000, { defense: defineAttribute(500), resistance: defineAttribute(50, 0, 100) }),
    targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: defineAttribute(0, -2, 2), restrictions: [] }, side: { value: side },
    hitbox: { shape: hit }, action: actionCapability(attack),
  });
  return createBattle([
    { hooks: Hooks.empty(), initial: {}, definition: actor('ALLY', casterAttack), position: [0, 0] },
    { hooks: Hooks.empty(), initial: {}, definition: { ...actor('ENEMY', action()),
      elemental: defineElemental(preset === "ALLY" ? allyBursts : enemyBursts),
    }, position: [1, 0] },
  ], { rows: 1, columns: 8 });
}

function victim(runtime) { return unitQueries.all(runtime).find(entry => entry.ref.id === 1); }

test('elemental runtime: unused neural paralysis survives recovery and the next burst resets its remaining charges', () => {
  let runtime = battle('ENEMY', 'NEURAL');
  runtime = effects.install(runtime, unitRef(victim(runtime)), stun, {
    ...effectInitial,
    expiration: { type: 'DEADLINE', tick: 301 },
  }).state;
  const events = [];
  for (let tick = 0; tick <= 300; tick++) events.push(...(runtime = stepBattle(runtime, [])).events);
  assert.equal(victim(runtime).elemental.recovery, null);
  assert.equal(events.some(event => event.type === 'ACTION_CANCELLED' && event.sourceUnitId === 1), false);
  events.push(...(runtime = stepBattle(runtime, [])).events);
  assert.equal(events.filter(event => event.type === 'ACTION_CANCELLED' && event.sourceUnitId === 1).length, 1);

  const request = { target: unitRef(victim(runtime)), source: null, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", parameters: { type: 'NEURAL', power: 1000 } };
  runtime = epDamage.applyDamage(request, epDamage.calculateDamage(runtime, request, null), null).state;
  while (runtime.tick <= 365) events.push(...(runtime = stepBattle(runtime, [])).events);
  const cancelled = events.filter(event => event.type === 'ACTION_CANCELLED' && event.sourceUnitId === 1);
  assert.equal(cancelled.length, 4);
  const hits = events.filter(event => event.type === 'DAMAGE' && event.targetUnitId === 0);
  assert.equal(hits.length > 0, true);
  assert.equal(cancelled.every(event => event.tick < hits[0].tick), true);
});

test('mania counts non-exempt releases once and each skill activation, caps self-damage and persists after recovery cancellation', () => {
  const attack = createAttack({
    id: 'mania-attack', normalAttack: true, hitType: null, applyWay: 'MELEE', period: { type: 'ATTACK_SPEED' }, timing: { type: 'FIXED', durationTicks: 0, triggers: [{ type: 'RELEASE', offsetTicks: 0 }] },
    select, output,
    afterOutput: (work, source, self) => dispatchReleased(work, actions.ref(self)),
  });
  const exempt = paralysisExemptAction({ ...attack, id: 'exempt-attack' });
  const skill = createSkillDefinition({
    id: 'mania-hit',
    activation: { trigger: 'MANUAL', startup: null, ignoreRestrictions: [], requirement: 0, cost: 0, initialize: () => ({ state: {}, duration: { type: 'TIME', durationTicks: 0 } }) },
    sp: { initial: 0, capacity: 30, recovery: { type: 'HIT', amount: 1 }, recoverySpeed: defineAttribute(0), recoveryMultiplier: defineAttribute(1) },
  });
  let work = createBattle([
    { hooks: Hooks.empty(), initial: {}, position: [0, 0], definition: definition('ALLY', {
      side: { value: 'ALLY' }, action: { ...actionCapability(attack, exempt), interval: defineAttribute(30), select: state => ({ state, value: [attack.id] }) },
      skill: { definition: skill },
    }) },
    { hooks: Hooks.empty(), initial: {}, position: [1, 0], definition: {
      id: 'blocked-output', side: { value: 'ENEMY' },
      vitality: defineVitality(100000),
      targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: defineAttribute(0, -2, 2), restrictions: [] }, hitbox: { shape: hit },
      hooks: Hooks.empty().set(hpDecrease.receiving, {
        priority: 0,
        id: 'block-output',
        invoke: (state, context, pending) => ({
          state, value: hpDecrease.cancel(pending, 'BLOCKED', context.forbidden),
        }),
      }),
    } },
  ]);
  const started = element(work, 'MANIA');
  work = started.state;
  const speed = state => resolveSpeed(getUnit(state, 0));
  assert.equal(speed(work), 150);
  assert.equal(getUnit(work, 0).vitality.health.hp, 100000);
  const exemptRound = actions.start(work, actions.ref(getUnit(work, 0).action.actions.get(exempt)));
  assert.notEqual(exemptRound.value, null);
  work = actions.advance(exemptRound.state, exemptRound.value);
  assert.ok(work.events.some(event => event.type === 'ACTION_RELEASED'));
  assert.equal(exemptRound.value.get(work), undefined);
  const pulses = [];
  const next = () => {
    work = stepBattle(work, []);
    pulses.push(...work.events.filter(event => event.type === 'DAMAGE' && event.targetUnitId === 0).map(event => event.amount));
  };
  while (work.tick < 30) next();
  assert.deepEqual(pulses, [200]);
  assert.equal(getUnit(work, 1).vitality.health.hp, 100000);
  assert.equal(getUnit(work, 0).skill.sp.value, 1);

  const activated = activateSkill(work, skillRef(getUnit(work, 0)), null);
  assert.notEqual(activated.value, null);
  work = activated.state;
  work = elemental.reduceDuration(work, unitRef(getUnit(work, 0)), 450);
  assert.equal(getUnit(work, 0).elemental.recovery, null);
  assert.deepEqual(getUnit(work, 0).elemental.ep, elementValues(1000));
  assert.equal(speed(work), 150);
  while (work.tick <= 450) next();
  assert.deepEqual(pulses.slice(0, 6), [200, 300, 400, 450, 550, 600]);
  assert.equal(pulses.length, 15);
  assert.equal(pulses.slice(6).every(amount => amount === 600), true);
  assert.equal(getUnit(work, 0).skill.sp.value, 15);
  assert.equal(speed(work), 100);
});

test('mania counts successful skill activations on a host without Action', () => {
  const skill = createSkillDefinition({
    id: 'mania-skill-only', sp: null,
    activation: { trigger: 'MANUAL', startup: null, ignoreRestrictions: [], requirement: 0, cost: 0, initialize: () => ({ state: {}, duration: { type: 'INFINITE' } }) },
  });
  let work = element(receiverBattle('ALLY', {
    skill: { definition: skill },
  }), 'MANIA').state;
  const first = activateSkill(work, skillRef(getUnit(work, 0)), null);
  assert.notEqual(first.value, null);
  const rejected = activateSkill(first.state, skillRef(getUnit(first.state, 0)), null);
  assert.equal(rejected.value, null);
  work = advance(rejected.state, 30);
  assert.equal(getUnit(work, 0).vitality.health.hp, 99850);

  work = finishSkill(work, first.value);
  const second = activateSkill(work, skillRef(getUnit(work, 0)), null);
  assert.notEqual(second.value, null);
  work = advance(second.state, 60);
  assert.equal(getUnit(work, 0).vitality.health.hp, 99650);
});

test('enemy mania ramps on its own Tick clock, stops with recovery and includes the final pulse', () => {
  const attack = action(10000);
  const skill = createSkillDefinition({
    id: 'enemy-mania-hit', activation: null,
    sp: { initial: 0, capacity: 30, recovery: { type: 'HIT', amount: 1 }, recoverySpeed: defineAttribute(0), recoveryMultiplier: defineAttribute(1) },
  });
  const setup = () => receiverBattle('ENEMY', {
    action: actionCapability(attack), skill: { definition: skill },
  });
  const speed = state => resolveSpeed(getUnit(state, 0));
  const damage = state => state.events.filter(event => event.type === 'DAMAGE');
  const started = element(setup(), 'MANIA');
  let work = started.state;
  assert.equal(speed(work), 120);
  assert.equal(damage(work).length, 0);
  work = advance(work, 30);
  assert.deepEqual(damage(work).map(event => [event.amount, event.damageType]), [[290, 'ELEMENTAL']]);
  const ep = getUnit(work, 0).elemental.ep;
  const recoverySpeed = value => setContribution('burstRecoverySpeed', {
    group: null,
    id: 'mania-clock', value: [modifier({ finalScaler: value })],
  });
  work = applyUnitChanges(work, unitRef(getUnit(work, 0)), recoverySpeed(0));
  work = advance(work, 60);
  assert.deepEqual(getUnit(work, 0).elemental.ep, ep);
  work = applyUnitChanges(work, unitRef(getUnit(work, 0)), recoverySpeed(2));
  work = advance(work, 90);
  assert.deepEqual(damage(work).map(event => event.amount), [290, 420, 550]);
  assert.equal(getUnit(work, 0).skill.sp.value, 0);
  work = effects.remove(work, started.value.application.burst, "CANCELLED");
  assert.equal(speed(work), 100);
  work = advance(work, 120);
  assert.equal(damage(work).length, 3);

  work = advance(element(setup(), 'MANIA').state, 450);
  assert.equal(damage(work).length, 15);
  assert.equal(damage(work).at(-1).amount, 2110);
  assert.equal(getUnit(work, 0).vitality.health.hp, 82000);
  assert.equal(getUnit(work, 0).elemental.recovery, null);
  assert.equal(speed(work), 100);
});
