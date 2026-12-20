// Contract: [Enemies](../../../../docs/content/enemies/README.md).
import { attribute, vitality } from "../helpers/attribute.js";
import { blocker } from "../../dist/core/unit/capability/blocking/index.js";
import { World } from "../../dist/core/geometry/coordinate.js";
import { fromTiles } from "../../dist/core/geometry/range.js";
import { inRange } from "../../dist/core/battle/targeting/index.js";
import { Hooks } from "../../dist/core/hook.js";
import { normal as normalSite } from "../../dist/content/terrain/condition.js";
import { advance as advanceBlocking, calculateOffset } from "../../dist/core/battle/blocking/index.js";
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enemyDatabase as database } from '../helpers/enemy-database.js';
import { selectEnemyData } from '../../dist/data/enemy-database.js';
import { loadLevel } from '../../dist/data/load.js';
import { compileSpawnSchedule } from '../../dist/content/level/schedule.js';
import { createEnemyResolver } from '../../dist/content/enemies/catalog.js';
import { resolve as resolveHound } from '../../dist/content/enemies/initial/hound/parameters.js';
import { create as createHound } from '../../dist/content/enemies/initial/hound/unit.js';
import { spawn } from "../helpers/unit.js";
import { advanceTo, advanceUntil } from "../helpers/scenario.js";

import { update, remove as removeUnit } from '../../dist/core/unit/operations.js';
import { start as startAction, ref as actionRef, hasExecution, resolveApplyWay } from '../../dist/core/unit/capability/action/index.js';
import { all } from '../../dist/core/unit/index.js';
import { allowsRestrictions, setCategory } from '../../dist/core/unit/capability/targetable/capability.js';
import { setContribution } from '../../dist/core/unit/capability/layer/index.js';
import { invisibleRestriction } from '../../dist/core/effects/visibility.js';
import { isSleeping, sleep } from '../../dist/core/effects/abnormal/index.js';
import { invincible } from '../../dist/core/effects/protection/index.js';
import { install } from '../../dist/core/effect/index.js';
import { advance as advanceAction } from '../../dist/core/unit/capability/action/index.js';
import { step } from '../../dist/core/battle/index.js';
import { advance as advanceSchedule } from '../../dist/core/battle/schedule/index.js';
import { battle as createBattle } from '../helpers/battle.js';
import { effectInitial } from "../helpers/effect.js";

const houndParameters = (level = 0, overwrittenData) =>
  resolveHound(selectEnemyData(database.get('enemy_1000_gopro'), level, overwrittenData));

function emptyBattle() {
  return createBattle([], { rows: 5, columns: 5, siteCondition: normalSite, rngState: 0 });
}

function advanceActionUntil(state, reference, untilTick) {
  for (let tick = state.tick; tick <= untilTick; tick++) state = advanceAction({ ...state, tick }, reference);
  return state;
}

function guard(state, position, blockCapacity = 1, restrictions = []) {
  return spawn(state, { hooks: Hooks.empty(),
    id: 'test-guard', targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions }, vitality: vitality(1000, { defense: attribute(40) }), side: { value: 'ALLY' }, profession: { base: "GUARD", sub: "DREADNOUGHT", extra: [] }, tags: { groups: [], filters: [] }, layer: { type: 'GROUND' },
    hitbox: { shape: { type: 'CIRCLE', offset: [0, 0], radius: 0.2 } },
    blocker: { calculateOffset, capacity: blockCapacity, rule: blocker.ground, restrictions: [] },
  }, position);
}

test('walking enemy content binds configured combat attributes without interpreting blocker capacity as block volume', () => {
  const configured = houndParameters(1, {
    levelType: { m_defined: true, m_value: 'BOSS' },
    attributes: {
      maxHp: { m_defined: true, m_value: 4000 },
      atk: { m_defined: false, m_value: 9999 },
      moveSpeed: { m_defined: true, m_value: 1.1 },
      hpRecoveryPerSec: { m_defined: true, m_value: 20 },
      epResistance: { m_defined: true, m_value: 30 },
      epDamageResistance: { m_defined: true, m_value: 45 },
      blockCnt: { m_defined: true, m_value: 0 },
    },
  });
  const regenerating = createHound(configured);

  assert.equal(regenerating.locomotion.halfBodyWidth, 0.20000000298023224);
  assert.deepEqual(regenerating.locomotion.steeringParameters, { steeringFactor: 8 / 30, maxSteeringForce: 10 / 900 });
  assert.equal(regenerating.route.alwaysCheckCurrentPoint, false);
  assert.equal(regenerating.vitality.recoverySpeed.default, 20);
  assert.equal(regenerating.rank.value, 'BOSS');
  assert.equal(regenerating.elemental.maxEp.default, 2000);
  assert.equal(regenerating.elemental.elementResistance.default, 30);
  assert.equal(regenerating.elemental.damageResistance.default, 45);
  assert.equal(regenerating.blockable.volume, 1);
  assert.throws(() => houndParameters(0, { prefabKey: { m_defined: true, m_value: 'enemy_1000_gopro_variant' } }), /unsupported enemy prefab/);
  assert.throws(() => houndParameters(0, { motion: { m_defined: true, m_value: 'FLY' } }), /unsupported enemy motion/);
});

function routeInitial(position, destination = null) {
  return { locomotion: { mode: 'WALK' }, facing: { direction: 'RIGHT' }, route: { plan: {
    startPosition: World.toTile(position), destination,
    checkpoints: [],
  }, offset: [0, 0] } };
}

test('tile targeting reaches the edge of a Heavy Defender Leader or Soul Vortex outside the tile', () => {
  const resolve = createEnemyResolver(database);
  const reaches = inRange([1, 2], fromTiles([[1, 0]], 'RIGHT'));

  function overlaps(id, gap) {
    const { definition } = resolve({ id, level: 0, overwrittenData: null });
    const position = [2.5 + gap, 2];
    const enemy = spawn(emptyBattle(), definition, position, routeInitial(position));
    return reaches(enemy.ref.get(enemy.state));
  }

  assert.equal(overlaps('enemy_1006_shield_2', 0.09), true);
  assert.equal(overlaps('enemy_1006_shield_2', 0.11), false);
  assert.equal(overlaps('enemy_1428_lrsoul', 0.24), true);
  assert.equal(overlaps('enemy_1428_lrsoul', 0.26), false);
});

test('stage overrides can grant and remove innate sleep immunity across enemy families', () => {
  const resolve = createEnemyResolver(database);
  function sleeps(id, overwrittenData) {
    const { definition } = resolve({ id, level: 0, overwrittenData });
    const enemy = spawn(emptyBattle(), definition, [1, 1], routeInitial([1, 1]));
    const applied = install(enemy.state, enemy.ref, sleep, effectInitial);
    return isSleeping(applied.state, enemy.ref);
  }

  const immunity = enabled => ({ attributes: { sleepImmune: { m_defined: true, m_value: enabled } } });
  assert.equal(sleeps('enemy_1254_lypa_2', null), false);
  assert.equal(sleeps('enemy_1254_lypa_2', immunity(false)), true);
  assert.equal(sleeps('enemy_1046_agent', immunity(true)), false);
});

test('a Military Hound stretches its attack to 96 ticks and hits on tick 42', () => {
  const { definition } = createEnemyResolver(database)({
    id: 'enemy_1325_cbgpro', level: 0,
    overwrittenData: { attributes: { baseAttackTime: { m_defined: true, m_value: 3.2 } } },
  });
  const defender = guard(emptyBattle(), [2, 2]);
  const hound = spawn(defender.state, definition, [2, 2.5], routeInitial([2, 2.5]));
  const started = advanceUntil(hound.state, state => hasExecution(state, hound.ref, null), 3);
  const before = advanceTo(started, started.tick + 41);
  assert.equal(defender.ref.get(before).vitality.health.hp, 1000);
  assert.equal(defender.ref.get(step(before, [])).vitality.health.hp, 750);
});

async function firstSpawn(stage) {
  const path = `../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_${stage}.json`;
  const level = await loadLevel(new URL(path, import.meta.url));
  const selection = { actions: [{ waveIndex: 0, fragmentIndex: 0, actionIndex: 0 }], branches: [] };
  const { schedule, rngState } = compileSpawnSchedule(level, selection, createEnemyResolver(database), 1);
  return createBattle([], {
    schedule, rngState, rows: level.mapData.map.length, columns: level.mapData.map[0].length,
  });
}

test('scheduled slugs strike their blocker on the authored frame and resume their route', async () => {
  const defender = guard(await firstSpawn('01'), [6, 0]);
  const slugs = state => all(state).filter(unit => unit.definition.id === 'enemy_1007_slime').toArray();
  const born = advanceUntil(defender.state, state => slugs(state).length === 1, 100);
  const [slug] = slugs(born);
  const started = advanceUntil(born, state => hasExecution(state, slug.ref, null), 60);
  assert.equal(slug.ref.get(started).blockable.relation.blocker, defender.ref);
  const before = advanceTo(started, started.tick + 9);
  assert.equal(defender.ref.get(before).vitality.health.hp, 1000);
  const hit = step(before, []);
  assert.equal(defender.ref.get(hit).vitality.health.hp, 910);

  const released = removeUnit(hit, defender.ref, { reason: 'RETREAT' });
  const next = advanceUntil(released, state => slugs(state).length === 2, 130);
  assert.ok(slug.ref.get(next).position[0] < 6);
});

test('the scheduled Hound Pro retains its variant identity, stats and ordinary visibility', async () => {
  const defender = guard(await firstSpawn('m01'), [25, 11]);
  const state = advanceUntil(defender.state, current => all(current).some(unit => unit.side.value === 'ENEMY'), 100);
  const enemy = all(state).find(unit => unit.side.value === 'ENEMY');
  assert.equal(enemy.definition.id, 'enemy_1000_gopro_2');
  assert.equal(enemy.vitality.health.hp, 1700);
  assert.ok(allowsRestrictions(state, defender.ref.get(state))(enemy));

  const mismatched = createEnemyResolver(new Map([[enemy.definition.id, database.get('enemy_1000_gopro')]]));
  assert.throws(() => mismatched({ id: enemy.definition.id, level: 0, overwrittenData: null }), /requested ID/);
});

test('scheduled hound faces its route after the first checkpoint has changed its birth position', () => {
  const definition = createHound(houndParameters());
  const plan = {
    startPosition: [1, 1], destination: null,
    checkpoints: [
      { type: 'APPEAR', position: [5, 1], offset: [0, 0] },
      { type: 'MOVE', position: [3, 1], offset: [0, 0], randomizeOffset: false },
    ],
  };
  const state = advanceSchedule(createBattle([], { schedule: {
    waves: [{ preDelayTicks: 0, postDelayTicks: 0, maxWaitingTicks: null,
      fragments: [{ preDelayTicks: 0, entries: [{
        definition, plan, mode: 'WALK', offset: [0, 0], randomRange: [0, 0], atTick: 0, order: 0, wait: 'WAVE', statistics: null, lifePointLoss: 0,
      }] }],
    }],
    branches: {},
  } }));
  const hounds = all(state).toArray();
  assert.equal(hounds.length, 1);
  const [hound] = hounds;
  assert.equal(hound.definition, definition);

  assert.deepEqual(hound.position, [5, 1]);
  assert.equal(hound.presence.present, true);
  assert.equal(hound.route.main.index, 1);
  assert.equal(hound.route.main.current.type, 'MOVE');
  assert.equal(hound.facing.direction, 'LEFT');
  assert.deepEqual(hound.locomotion.velocity, [0, 0]);
});

test('a hound attacks its hidden blocker while still respecting invincibility', () => {
  const definition = createHound(houndParameters());
  const [action] = definition.action.definitions;
  const blocker = guard(emptyBattle(), [2, 2], 1, [{ id: 'hidden', group: null, value: invisibleRestriction }]);
  const hound = spawn(blocker.state, definition, [2, 2.5], routeInitial([2, 2.5]));
  const before = advanceBlocking(hound.state);
  assert.equal(resolveApplyWay(hound.ref.get(before)), "MELEE");
  assert.equal(allowsRestrictions(before, hound.ref.get(before))(blocker.ref.get(before)), false);
  const started = startAction(before, actionRef(hound.ref.get(before).action.actions.get(action)));
  assert.notEqual(started.value, null);
  const hit = advanceActionUntil(started.state, started.value, 18);
  assert.equal(blocker.ref.get(hit).vitality.health.hp, 850);

  const protectedState = install(before, blocker.ref, invincible, effectInitial).state;
  const protectedStart = startAction(protectedState, actionRef(hound.ref.get(before).action.actions.get(action)));
  assert.notEqual(protectedStart.value, null);
  assert.equal(blocker.ref.get(advanceActionUntil(protectedStart.state, protectedStart.value, 18)).vitality.health.hp, 1000);
});

function spawnCrossbowman(state, position, destination = null) {
  const { definition } = createEnemyResolver(database)({
    id: 'enemy_1003_ncbow', level: 0, overwrittenData: null,
  });
  return spawn(state, definition, position, routeInitial(position, destination));
}

test('crossbow ignores hidden, aerial and device targets at range but strikes its hidden blocker', () => {
  const hidden = guard(emptyBattle(), [2, 2], 1, [{ id: 'innate', group: null, value: invisibleRestriction }]);
  const device = guard(hidden.state, [2, 3], 0);
  const aerial = guard(update(device.state, device.ref, setCategory('DEVICE')), [2, 3.5], 0);
  const state = update(aerial.state, aerial.ref, setContribution({
    id: 'test/layer', group: { id: 'layer', priority: 0 }, value: 'AIR',
  }));
  const bow = spawnCrossbowman(state, [2, 2.5]);
  const blocked = step(bow.state, []);
  assert.equal(hasExecution(blocked, bow.ref, null), false);
  const melee = step(blocked, []);
  const hit = advanceTo(melee, melee.tick + 15);
  assert.equal(hidden.ref.get(hit).vitality.health.hp, 800);
});

test('crossbow releases on the authored event, hits on contact, and moves after recovery', () => {
  const position = [2, 3.5];
  const target = guard(emptyBattle(), [2, 2], 0);
  const bow = spawnCrossbowman(target.state, position, { type: 'MOVE', position: [4, 3] });

  const beforeLaunch = advanceTo(bow.state, 16);
  assert.equal(beforeLaunch.battlefield.projectiles.size, 0);
  const launched = step(beforeLaunch, []);
  assert.equal(launched.battlefield.projectiles.size, 1);

  const beforeImpact = advanceTo(launched, 21);
  assert.equal(target.ref.get(beforeImpact).vitality.health.hp, 1000);
  const hit = step(beforeImpact, []);
  assert.equal(target.ref.get(hit).vitality.health.hp, 800);

  const recovering = advanceTo(hit, 30);
  assert.deepEqual(bow.ref.get(recovering).position, position);
  assert.ok(bow.ref.get(step(recovering, [])).position[0] > position[0]);
});

test('crossbow switching between ranged and blocker melee preserves independent cooldowns', () => {
  const target = guard(emptyBattle(), [2, 2], 0);
  const bow = spawnCrossbowman(target.state, [2, 3.5]);
  const firstShot = advanceTo(bow.state, 30);
  assert.equal(target.ref.get(firstShot).vitality.health.hp, 800);

  const blocker = guard(firstShot, [2, 3]);
  const blocked = step(blocker.state, []);
  const melee = step(blocked, []);
  const hit = advanceTo(melee, melee.tick + 15);
  assert.equal(blocker.ref.get(hit).vitality.health.hp, 800);

  const unblocked = removeUnit(hit, blocker.ref, { reason: 'RETREAT' });
  const beforeSecondShot = advanceTo(unblocked, 72 + 16);
  assert.equal(target.ref.get(beforeSecondShot).vitality.health.hp, 800);
  assert.equal(beforeSecondShot.battlefield.projectiles.size, 0);
  assert.equal(step(beforeSecondShot, []).battlefield.projectiles.size, 1);
});

test('crossbow does not launch an arrow when its bound target leaves before release', () => {
  const target = guard(emptyBattle(), [2, 2], 0);
  const bow = spawnCrossbowman(target.state, [2, 2.5]);
  const departed = removeUnit(advanceTo(bow.state, 16), target.ref, { reason: 'RETREAT' });
  const other = guard(departed, [2, 1.5], 0);
  const released = step(other.state, []);
  assert.ok(released.events.some(event => event.type === 'ACTION_RELEASED' && event.execution.host === bow.ref));
  assert.equal(released.battlefield.projectiles.size, 0);
});
