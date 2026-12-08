// Contract: [Earthspirit](../../../../../docs/content/operators/supporter/decel-binder/earthspirit.md), [Podenco](../../../../../docs/content/operators/supporter/decel-binder/podenco.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, chargeAndActivate, advanceTo, advanceUntil, near } from "../../../../helpers/scenario.js";
import { create as earthspirit } from "../../../../../dist/content/operators/supporter/decel-binder/earthspirit/unit.js";
import { resolve as resolveEarthspirit } from "../../../../../dist/content/operators/supporter/decel-binder/earthspirit/parameters.js";
import { create as podenco } from "../../../../../dist/content/operators/supporter/decel-binder/podenco/unit.js";
import { resolve as resolvePodenco } from "../../../../../dist/content/operators/supporter/decel-binder/podenco/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { sluggish, silence } from "../../../../../dist/core/effects/abnormal/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";

const base = { elite: 2, level: 70, potential: 5, trust: 100, skillLevel: 10, skillIndex: 0, module: null };
const slow = (state, ref) => forHost(state, ref).find(effect => effect.definition === sluggish && effect.lifecycle === "ACTIVE");
const hp = (state, ref) => ref.get(state).vitality.health.hp;

test("Decel Binder normal hit applies non-resistable finite sluggish to an air enemy; Earthspirit extends it", () => {
    const p = resolveEarthspirit({ ...base, module: { id: "uniequip_002_skgoat", level: 3 } }, tables);
    assert.equal(p.slowTicks, 46);
    const source = placeOperator(battle(), earthspirit(p), [1, 1]);
    const enemy = target(source.state, [3, 1], { layer: { type: "AIR" } });
    const attack = resolveAttack(enemy.state, source.ref.get(enemy.state));
    const active = chargeAndActivate(enemy.state, source.ref, 100);
    assert.ok(active.value);
    let state = advanceUntil(active.state, current => hp(current, enemy.ref) < 10000, 75);
    near(hp(state, enemy.ref), 10000 - attack * 1.8);
    const applied = slow(state, enemy.ref);
    assert.ok(applied);
    assert.equal(applied.resistable, false);
    assert.equal(applied.expiration.type, "DURATION");
    assert.ok(!forHost(state, enemy.ref).some(effect => effect.definition === silence));
    state = remove(state, source.ref, { reason: "SCRIPT" });
    state = advanceTo(state, state.tick + 45);
    assert.ok(slow(state, enemy.ref));
    state = advanceTo(state, state.tick + 1);
    assert.equal(slow(state, enemy.ref), undefined);
});

test("Podenco normal hit uses the same damage and base 24-tick sluggish trait", () => {
    const p = resolvePodenco({ ...base, skillIndex: 1 }, tables);
    assert.equal(p.slowTicks, 24);
    const source = placeOperator(battle(), podenco(p), [1, 1]);
    const enemy = target(source.state, [3, 1]);
    const attack = resolveAttack(enemy.state, source.ref.get(enemy.state));
    let state = step(enemy.state, []);
    const startedAt = source.ref.get(state).action.actions.get("normal-attack").execution.startedAtTick;
    state = advanceTo(state, startedAt + 12);
    assert.ok(!state.events.some(event => event.type === "ACTION_RELEASED"));
    state = step(state, []);
    assert.ok(state.events.some(event => event.type === "ACTION_RELEASED"));
    state = advanceUntil(state, current => hp(current, enemy.ref) < 10000, 75);
    near(hp(state, enemy.ref), 10000 - attack);
    assert.ok(slow(state, enemy.ref));
    assert.ok(!forHost(state, enemy.ref).some(effect => effect.definition === silence));
    assert.equal(slow(state, enemy.ref).expiration.duration, 24);
});
