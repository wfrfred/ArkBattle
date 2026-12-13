// Contract: [Earthspirit](../../../../../docs/content/operators/supporter/decel-binder/earthspirit.md), [Podenco](../../../../../docs/content/operators/supporter/decel-binder/podenco.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create as angelina } from "../../../../../dist/content/operators/supporter/decel-binder/angelina/unit.js";
import { resolve as resolveAngelina } from "../../../../../dist/content/operators/supporter/decel-binder/angelina/parameters.js";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, chargeAndActivate, advanceTo, advanceUntil, near } from "../../../../helpers/scenario.js";
import { create as earthspirit } from "../../../../../dist/content/operators/supporter/decel-binder/earthspirit/unit.js";
import { resolve as resolveEarthspirit } from "../../../../../dist/content/operators/supporter/decel-binder/earthspirit/parameters.js";
import { create as podenco } from "../../../../../dist/content/operators/supporter/decel-binder/podenco/unit.js";
import { resolve as resolvePodenco } from "../../../../../dist/content/operators/supporter/decel-binder/podenco/parameters.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { setTiles } from "../../../../../dist/core/unit/capability/range/index.js";
import { appear, disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import { spawn } from "../../../../helpers/unit.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { sluggish, silence } from "../../../../../dist/core/effects/abnormal/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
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

const relocate = (state, target, position) => update(update(state, target, disappear()), target, appear(position));

test("DEC-X increases SP recovery for a present ranked enemy inside its fixed grid range", () => {
    const host = placeOperator(battle(), podenco(resolvePodenco({ ...base, skillIndex: 1, module: { id: "uniequip_002_podego", level: 3 } }, tables)), [2, 1]);
    const fringe = spawn(host.state, {
        id: "enemy-device", hooks: Hooks.empty(),
        side: { value: "ENEMY" }, rank: { value: "NORMAL" },
        vitality: vitality(1000), presence: {},
        targetable: { category: "DEVICE", hatred: "ROUTE_DISTANCE", taunt: attribute(0), restrictions: [] },
    }, [4.55, 1]);
    let state = update(fringe.state, host.ref, setTiles([]));
    state = step(state, []);
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1);

    state = relocate(state, fringe.ref, [4.49, 1]);
    state = step(state, []);
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1.2);

    state = update(state, fringe.ref, disappear());
    state = step(state, []);
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1);
});

test("DEC-X contact grants one bonus across enemies and follows the current mode's tiles", () => {
    const p = resolveAngelina({ ...base, skillIndex: 2, module: { id: "uniequip_003_aglina", level: 1 } }, tables);
    const host = placeOperator(battle(), angelina(p), [1, 1]);
    const ground = target(host.state, [3, 1]);
    const air = target(ground.state, [3, 1], { layer: { type: "AIR" } });
    let state = step(air.state, []);
    near(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1.2);
    state = remove(state, ground.ref, { reason: "SCRIPT" });
    near(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1.2);
    state = step(update(state, host.ref, setTiles([])), []);
    near(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1);
});
