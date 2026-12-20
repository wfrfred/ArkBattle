import { attribute, vitality } from "../../helpers/attribute.js";
// Contract: [projectile](../../../../../docs/architecture/projectile.md).
import { compose } from "../../../dist/core/unit/index.js";
import { Hooks } from "../../../dist/core/hook.js";
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawn } from '../../helpers/unit.js';
import { battle as createBattle } from '../../helpers/battle.js';
import { normal as normalSite } from '../../../dist/content/terrain/condition.js';
import { remove as removeUnit, update as updateUnits } from '../../../dist/core/unit/operations.js';
import { appear, disappear } from '../../../dist/core/unit/capability/presence/index.js';
import * as projectiles from '../../../dist/core/projectile/index.js';
import { advance } from '../../../dist/core/projectile/operations.js';
import { createArrow } from '../../../dist/content/enemies/initial/crossbowman/projectile.js';
import { targetApplied } from '../../../dist/core/battle/resource/hp/damage/index.js';
import { setAttackContribution } from '../../../dist/core/unit/capability/offense/index.js';
import { create as modifier } from '../../../dist/core/common/modifier.js';

function setup(targetHooks = Hooks.empty()) {
  const source = spawn(createBattle([], { rows: 1, columns: 32, siteCondition: normalSite, rngState: 0 }), { hooks: Hooks.empty(),
    id: 'source', offense: { attack: attribute(40) },
  }, [0, 0]);
  const target = spawn(source.state, { hooks: targetHooks,
    id: 'target', vitality: vitality(1000),
    presence: {}, targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [{ id: 'hidden', group: null, value: {
      allows: () => false,
    } }] },
  }, [1, 0]);
  const battle = target.state;
  const state = {
    source: source.ref, target: target.ref, destination: target.ref.get(battle).position,
    cachedAtk: 40, attackHit: "HIT", speedPerTick: 1, elapsedTicks: 0,
  };
  return { battle, source: source.ref, target: target.ref, state };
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
  let state = updateUnits(launched.state, fixture.target, compose(appear([3, 0]), disappear()));
  state = step(state, 1);
  assert.deepEqual(launched.value.get(state).position, [1, 0]);
  state = step(state, 2);
  state = step(state, 3);
  assert.equal(fixture.target.get(state).vitality.health.hp, 1000);
  assert.equal(launched.value.get(state), undefined);

  state = updateUnits(state, fixture.target, appear([3.05, 0]));
  const visible = launch(state, fixture.state, [2, 0]);
  state = step(visible.state, 4);
  assert.equal(fixture.target.get(state).vitality.health.hp, 960);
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

  assert.equal(fixture.target.get(eliminated).vitality.health.hp, 1000);
  assert.equal(fixture.target.get(removed).vitality.health.hp, 960);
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
      return { state, value: undefined };
    },
  }));
  const launched = launch(fixture.battle, { ...fixture.state, destination: [0, 0] });
  arrow = launched.value;
  const before = arrow.get(launched.state);
  const after = step(launched.state, 1);

  assert.equal(hits, 1);
  assert.equal(fixture.target.get(after).vitality.health.hp, 960);
  assert.equal(arrow.get(after), undefined);
  assert.strictEqual(arrow.get(launched.state), before);
  assert.deepEqual(before.position, [0, 0]);
});

test('an arrow falls back to its launch attack after removal and retains its sampled hit result', () => {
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
  const boosted = updateUnits(launched.state, fixture.source, setAttackContribution({
    id: 'after-launch', group: null, value: [modifier({ addition: 20 })],
  }));
  const withSource = step(boosted, 1);
  assert.equal(fixture.target.get(withSource).vitality.health.hp, 940);
  const withoutSource = removeUnit(boosted, fixture.state.source, { reason: "SCRIPT" });
  const after = step(withoutSource, 1);
  assert.equal(fixture.target.get(after).vitality.health.hp, 960);
  assert.deepEqual(sources, [fixture.source, null]);
  assert.deepEqual(killers, [fixture.source, fixture.source]);

  const missed = launch(fixture.battle, { ...fixture.state, attackHit: "HIT_FAILED" });
  const departed = removeUnit(missed.state, fixture.source, { reason: "SCRIPT" });
  assert.equal(fixture.target.get(step(departed, 1)).vitality.health.hp, 1000);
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
  const tracked = step(updateUnits(launched.state, fixture.target, appear([3.05, 0])), 1);
  const other = spawn(removeUnit(tracked, fixture.state.target, { reason: "SCRIPT" }), { hooks: Hooks.empty(),
    id: 'nearby', vitality: vitality(100),
  }, [3, 0]);
  const withoutTarget = other.state;
  const flying = step(withoutTarget, 2);
  assert.deepEqual(launched.value.get(flying).position, [2, 0]);
  const after = step(flying, 3);

  assert.deepEqual(ended, [{ reason: 'ARRIVED', position: [3, 0] }]);
  assert.equal(other.ref.get(after).vitality.health.hp, 100);
  assert.equal(after.battlefield.projectiles.size, 0);
});


test('an arrow expires after five seconds of advancement before a same-tick arrival', () => {
  const fixture = setup();
  const movedTarget = updateUnits(fixture.battle, fixture.target, appear([150, 0]));
  const definition = createArrow();
  const ended = [];
  const launched = launch(movedTarget, { ...fixture.state, destination: [150, 0] }, [0, 0], {
    ...definition,
    onEnd(battle, self, reason) {
      ended.push({ reason, position: self.position, tick: battle.tick });
      return definition.onEnd(battle, self, reason);
    },
  });
  let state = launched.state;
  for (let tick = 0; tick < 149; tick++) {
    state = step(state, tick);
  }
  assert.deepEqual(launched.value.get(state).position, [149, 0]);
  assert.equal(fixture.target.get(state).vitality.health.hp, 1000);
  state = step(updateUnits(state, fixture.target, appear([149.5, 0])), 149);
  assert.deepEqual(ended, [{ reason: 'EXPIRED', position: [149, 0], tick: 149 }]);
  assert.equal(fixture.target.get(state).vitality.health.hp, 960);
  assert.equal(launched.value.get(state), undefined);
});
