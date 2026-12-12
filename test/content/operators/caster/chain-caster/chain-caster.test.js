// Contract: [Chain Caster](../../../../../docs/content/operators/caster/chain-caster/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/caster/chain-caster/astgenne/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/chain-caster/astgenne/unit.js";
import { launcher } from "../../../../../dist/content/operators/caster/chain-caster/projectile.js";
import { remove, setHook, update } from "../../../../../dist/core/unit/index.js";
import { targetApplied } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { sluggish } from "../../../../../dist/core/effects/abnormal/index.js";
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
    const hit = [first, third, fourth];
    assert.deepEqual(damaged.map(e => e.targetUnitId), hit.map(t => t.ref.id));
    near(damaged[1].amount, parameters.attributes.attack * 0.85 ** 2);
    for (const recipient of hit) {
        assert.ok(forHost(state, recipient.ref).some(e => e.definition === sluggish));
    }
    assert.ok(!forHost(state, fifth.ref).some(e => e.definition === sluggish));
});

test("CHA-Y uses unattenuated damage for ordinary and enhanced chains", () => {
    const parameters = resolve({
        elite: 2, level: 70, potential: 1, trust: 100,
        skillIndex: 0, skillLevel: 10, module: { id: "uniequip_002_halo", level: 1 },
    }, tables);
    const source = placeOperator(battle(), create(parameters), [1, 1]);
    const first = target(source.state, [2, 1]);
    const second = target(first.state, [2.6, 1]);
    for (const [chain, scale] of [[parameters.chain, 1], [parameters.skill.chain, parameters.skill.scale]]) {
        const shot = launcher("test-chain", chain, scale)(second.state, source.ref, first.ref, "HIT");
        const state = advanceUntil(shot.state, s => shot.value.get(s) === undefined, 20);
        const hits = state.events.filter(e => e.type === "DAMAGE");
        assert.deepEqual(hits.map(e => e.targetUnitId), [first.ref.id, second.ref.id]);
        near(hits[1].amount, hits[0].amount);
    }
});
