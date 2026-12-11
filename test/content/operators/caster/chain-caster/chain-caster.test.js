// Contract: [Chain Caster](../../../../../docs/content/operators/caster/chain-caster/astgenne.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/caster/chain-caster/astgenne/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/chain-caster/astgenne/unit.js";
import { launcher } from "../../../../../dist/content/operators/caster/chain-caster/projectile.js";
import { remove, setHook, update } from "../../../../../dist/core/unit/index.js";
import { targetApplied } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { sluggish } from "../../../../../dist/core/effects/abnormal/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { advanceUntil, near, placeOperator, target } from "../../../../helpers/scenario.js";

test("a chain roots at the arrival position and preserves locked slots when a later target leaves", () => {
    const parameters = resolve({
        elite: 2, level: 70, potential: 1, trust: 100,
        skillIndex: 0, skillLevel: 10, module: null,
    }, tables);
    const source = placeOperator(battle(), create(parameters), [1, 1]);
    const traced = target(source.state, [3, 1]);
    const first = target(traced.state, [3.5, 1]);
    const second = target(first.state, [4.6, 1], { layer: { type: "AIR" } });
    const third = target(second.state, [5.7, 1]);
    const fourth = target(third.state, [6.8, 1]);
    const fifth = target(fourth.state, [7.9, 1]);
    const prepared = update(fifth.state, first.ref, setHook(targetApplied, {
        id: "test/remove-next-target", priority: 0,
        invoke: state => ({ state: remove(state, second.ref, { reason: "SCRIPT" }), value: undefined }),
    }));
    const launched = launcher("test-chain", parameters.chain, 1)(prepared, source.ref, traced.ref, "HIT");
    const state = advanceUntil(remove(launched.state, traced.ref, { reason: "SCRIPT" }), s => launched.value.get(s) === undefined, 20);

    const damaged = state.events.filter(e => e.type === "DAMAGE");
    const hit = [[first, 0], [third, 2], [fourth, 3]];
    assert.deepEqual(damaged.map(e => e.targetUnitId), hit.map(([t]) => t.ref.id));
    for (let i = 0; i < hit.length; i++) {
        const [recipient, slot] = hit[i];
        near(damaged[i].amount, parameters.attributes.attack * 0.85 ** slot);
        assert.ok(forHost(state, recipient.ref).some(e => e.definition === sluggish));
    }
    assert.equal(second.ref.get(state), undefined);
    assert.ok(!forHost(state, fifth.ref).some(e => e.definition === sluggish));
    assert.equal(projectiles.all(state).some(p => p.definition.id === "test-chain"), false);
});

test("CHA-Y uses unattenuated damage for ordinary and enhanced chains", () => {
    const parameters = resolve({
        elite: 2, level: 70, potential: 1, trust: 100,
        skillIndex: 0, skillLevel: 10, module: { id: "uniequip_002_halo", level: 1 },
    }, tables);
    const source = placeOperator(battle(), create(parameters), [1, 1]);
    const first = target(source.state, [2, 1]);
    const second = target(first.state, [2.6, 1]);
    const ordinary = launcher("test-ordinary", parameters.chain, 1)(second.state, source.ref, first.ref, "HIT");
    const enhanced = launcher("test-enhanced", parameters.skill.chain, parameters.skill.scale)(ordinary.state, source.ref, first.ref, "HIT");
    const state = advanceUntil(enhanced.state, s => ordinary.value.get(s) === undefined && enhanced.value.get(s) === undefined, 20);

    const damage = state.events.filter(e => e.type === "DAMAGE");
    assert.deepEqual(damage.map(e => e.targetUnitId), [first.ref.id, second.ref.id, first.ref.id, second.ref.id]);
    near(damage[0].amount, parameters.attributes.attack);
    near(damage[1].amount, damage[0].amount);
    near(damage[2].amount, parameters.attributes.attack * parameters.skill.scale);
    near(damage[3].amount, damage[2].amount);
});
