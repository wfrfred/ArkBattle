import { attribute, vitality } from "../../helpers/attribute.js";
// Contract: [projectile](../../../docs/architecture/projectile.md).
import { compose } from "../../../dist/core/unit/index.js";
import { Hooks } from "../../../dist/core/hook.js";
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixtureBattle, initialize } from '../../helpers/unit.js';
import { add as addUnit, remove as removeUnit, update as updateUnits } from '../../../dist/core/unit/operations.js';
import { appear, disappear } from '../../../dist/core/unit/capability/presence/index.js';
import { getUnit } from '../../helpers/unit.js';
import * as projectiles from '../../../dist/core/projectile/index.js';
import { advance } from '../../../dist/core/projectile/operations.js';
import { ref } from '../../../dist/core/unit/query.js';
import { createArrow } from '../../../dist/content/enemies/crossbowman/projectile.js';
import { targetApplied } from '../../../dist/core/battle/resource/hp/damage/index.js';
import { setAttackContribution } from '../../../dist/core/unit/capability/offense/index.js';
import { create as modifier } from '../../../dist/core/common/modifier.js';

function setup(targetHooks = Hooks.empty()) {
  const source = initialize({ id: 0, position: [0, 0], definition: { hooks: Hooks.empty(),
    id: 'source', offense: { attack: attribute(40) },
  } });
  const target = initialize({ id: 1, position: [1, 0], definition: { hooks: targetHooks,
    id: 'target', vitality: vitality(1000),
    presence: {}, targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [{ id: 'hidden', group: null, value: {
      allows: () => false,
    } }] },
  } });
  const battle = addUnit(addUnit(fixtureBattle(), source), target);
  const state = {
    source: ref(source), target: ref(target), destination: target.position,
    cachedAtk: 40, speedPerTick: 1, elapsedTicks: 0,
    launchedAtTick: 0,
  };
  return { battle, source, target, state };
}

function launch(battle, state, position = [0, 0], definition = createArrow()) {
  const initialized = projectiles.initialize(battle, { definition, position, side: 'ENEMY', state });
  return {
    state: projectiles.add(initialized.state, initialized.value),
    value: projectiles.ref(initialized.value),
  };
}

function step(battle, tick) {
  return advance({ ...battle, tick }, projectiles.all(battle).map(projectiles.ref));
}

test('locked arrows follow a disappeared target position and separate identity hits from damage reception', () => {
  const fixture = setup();
  const launched = launch(fixture.battle, fixture.state);
  let state = updateUnits(launched.state, ref(fixture.target), compose(appear([3, 0]), disappear()));
  state = step(state, 1);
  assert.deepEqual(launched.value.get(state).position, [1, 0]);
  assert.deepEqual(launched.value.get(state).state.destination, [3, 0]);
  state = step(state, 2);
  state = step(state, 3);
  assert.equal(getUnit(state, 1).vitality.health.hp, 1000);
  assert.equal(launched.value.get(state), undefined);

  state = updateUnits(state, ref(fixture.target), appear([3.05, 0]));
  const visible = launch(state, fixture.state, [2, 0]);
  state = step(visible.state, 4);
  assert.equal(getUnit(state, 1).vitality.health.hp, 960);
  assert.equal(visible.value.get(state), undefined);
});

test('elimination skips the arrow fallback hit while explicit removal performs it once', () => {
  const fixture = setup();
  const definition = { ...createArrow(), eliminatable: true };
  const launched = launch(fixture.battle, fixture.state, [0, 0], definition);
  const arrow = launched.value.get(launched.state);
  assert.ok(arrow && projectiles.hasEliminatable(arrow));
  const eliminated = projectiles.remove(launched.state, projectiles.ref(arrow), 'ELIMINATED');
  const removed = projectiles.remove(launched.state, launched.value, 'EXPLICIT');

  assert.equal(getUnit(eliminated, 1).vitality.health.hp, 1000);
  assert.equal(getUnit(removed, 1).vitality.health.hp, 960);
  assert.equal(eliminated.battlefield.projectiles.size, 0);
  assert.equal(removed.battlefield.projectiles.size, 0);
});

test('an arrow publishes its arrival before dealing damage once', () => {
  let arrow;
  let hits = 0;
  const fixture = setup(Hooks.empty().set(targetApplied, {
    id: 'observe-hit',
    priority: 0,
    invoke(state) {
      hits++;
      const current = arrow.get(state);
      assert.deepEqual(current.position, [1, 0]);
      assert.deepEqual(current.state.destination, [1, 0]);
      assert.equal(current.state.elapsedTicks, 1);
      return { state, value: undefined };
    },
  }));
  const launched = launch(fixture.battle, { ...fixture.state, destination: [0, 0] });
  arrow = launched.value;
  const before = arrow.get(launched.state);
  const after = step(launched.state, 1);

  assert.equal(hits, 1);
  assert.equal(getUnit(after, 1).vitality.health.hp, 960);
  assert.equal(arrow.get(after), undefined);
  assert.strictEqual(arrow.get(launched.state), before);
  assert.deepEqual(before.position, [0, 0]);
  assert.deepEqual(before.state.destination, [0, 0]);
  assert.equal(before.state.elapsedTicks, 0);
});

test('an arrow reads current source attack and falls back to its launch sample after removal', () => {
  const sources = [];
  const killers = [];
  const fixture = setup(Hooks.empty().set(targetApplied, {
    id: 'observe-source',
    priority: 0,
    invoke(battle, context) {
      sources.push(context.request.source);
      killers.push(context.request.killer);
      return { state: battle, value: undefined };
    },
  }));
  const launched = launch(fixture.battle, { ...fixture.state, cachedAtk: 40 });
  const boosted = updateUnits(launched.state, ref(fixture.source), setAttackContribution({
    id: 'after-launch', group: null, value: [modifier({ addition: 20 })],
  }));
  const withSource = step(boosted, 1);
  assert.equal(getUnit(withSource, 1).vitality.health.hp, 940);
  const withoutSource = removeUnit(boosted, fixture.state.source, { reason: "SCRIPT" });
  const after = step(withoutSource, 1);
  assert.equal(getUnit(after, 1).vitality.health.hp, 960);
  assert.deepEqual(sources, [ref(fixture.source), null]);
  assert.deepEqual(killers, [ref(fixture.source), ref(fixture.source)]);
});

test('an arrow continues toward the last locked position after its target goes away', () => {
  const fixture = setup();
  const definition = createArrow();
  const ended = [];
  const launched = launch(fixture.battle, fixture.state, [0, 0], {
    ...definition,
    onEnd(battle, self, reason) {
      ended.push({ reason, position: self.position });
      return definition.onEnd(battle, self, reason);
    },
  });
  const tracked = step(updateUnits(launched.state, ref(fixture.target), appear([3.05, 0])), 1);
  const other = initialize({ id: 2, position: [3, 0], definition: { hooks: Hooks.empty(),
    id: 'nearby', vitality: vitality(100),
  } });
  const withoutTarget = addUnit(removeUnit(tracked, fixture.state.target, { reason: "SCRIPT" }), other);
  const flying = step(withoutTarget, 2);
  assert.deepEqual(launched.value.get(flying).position, [2, 0]);
  const after = step(flying, 3);

  assert.deepEqual(ended, [{ reason: 'ARRIVED', position: [3, 0] }]);
  assert.equal(getUnit(after, 2).vitality.health.hp, 100);
  assert.equal(after.battlefield.projectiles.size, 0);
});


test('an arrow expires after five seconds of advancement before a same-tick arrival', () => {
  const fixture = setup();
  const movedTarget = updateUnits(fixture.battle, ref(fixture.target), appear([150, 0]));
  const definition = createArrow();
  const ended = [];
  const launched = launch(movedTarget, { ...fixture.state, destination: [150, 0] }, [0, 0], {
    ...definition,
    onEnd(battle, self, reason) {
      ended.push({ reason, position: self.position, destination: self.state.destination, elapsedTicks: self.state.elapsedTicks });
      return definition.onEnd(battle, self, reason);
    },
  });
  let state = launched.state;
  for (let tick = 0; tick < 149; tick++) {
    state = step(state, tick);
  }
  assert.deepEqual(launched.value.get(state).position, [149, 0]);
  assert.equal(getUnit(state, 1).vitality.health.hp, 1000);
  state = step(updateUnits(state, ref(fixture.target), appear([149.5, 0])), 149);
  assert.deepEqual(ended, [{ reason: 'EXPIRED', position: [149, 0], destination: [150, 0], elapsedTicks: 150 }]);
  assert.equal(getUnit(state, 1).vitality.health.hp, 960);
  assert.equal(launched.value.get(state), undefined);
});
