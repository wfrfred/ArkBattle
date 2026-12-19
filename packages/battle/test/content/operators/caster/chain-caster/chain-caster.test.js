// Contract: [Chain Caster](../../../../../../../docs/content/operators/caster/chain-caster/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { projectileImpact } from "../../../../../dist/content/common/projectiles/event.js";
import { isContentEvent } from "../../../../../dist/core/battle/index.js";
import { resolve } from "../../../../../dist/content/operators/caster/chain-caster/astgenne/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/chain-caster/astgenne/unit.js";
import { projectile } from "../../../../../dist/content/operators/caster/chain-caster/astgenne/attack.js";
import { launcher } from "../../../../../dist/content/operators/caster/chain-caster/projectile.js";
import { resolve as resolvePassenger } from "../../../../../dist/content/operators/caster/chain-caster/passenger/parameters.js";
import { create as passenger } from "../../../../../dist/content/operators/caster/chain-caster/passenger/unit.js";
import * as shots from "../../../../../dist/core/projectile/index.js";
import { remove, setHook, update } from "../../../../../dist/core/unit/index.js";
import { targetApplied } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { sluggish } from "../../../../../dist/core/effects/abnormal/index.js";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import {
    advanceTo,
    advanceUntil,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";

function launch(chain, attackScale) {
    return launcher({ projectileId: "test-chain", ...projectile(chain), attackScale });
}

test("a chain roots at the arrival position and preserves locked slots when a later target leaves", () => {
    const parameters = resolve(
        {
            elite: 2,
            level: 70,
            potential: 1,
            trust: 100,
            skillIndex: 0,
            skillLevel: 10,
            module: null,
        },
        tables,
    );
    const source = placeOperator(battle(), create(parameters), [1, 1]);
    const traced = target(source.state, [3, 1]);
    const first = target(traced.state, [3.5, 1]);
    const second = target(first.state, [4.6, 1], { layer: { type: "AIR" } });
    const third = target(second.state, [5.7, 1]);
    const fourth = target(third.state, [6.8, 1]);
    const fifth = target(fourth.state, [7.9, 1]);
    const prepared = update(
        fifth.state,
        first.ref,
        setHook(targetApplied, {
            id: "test/remove-next-target",
            priority: 0,
            invoke: (state) => ({
                state: remove(state, second.ref, { reason: "SCRIPT" }),
                value: undefined,
            }),
        }),
    );
    const launched = launch(parameters.chain, 1)(prepared, source.ref, traced.ref, "HIT");
    const state = advanceUntil(
        remove(launched.state, traced.ref, { reason: "SCRIPT" }),
        (s) => launched.value.get(s) === undefined,
        20,
    );

    const damaged = state.events.filter((e) => e.type === "DAMAGE");
    const hit = [first, third, fourth];
    assert.deepEqual(
        damaged.map((e) => e.target),
        hit.map((t) => t.ref),
    );
    const impacts = state.events.filter((e) => isContentEvent(e, projectileImpact));
    assert.equal(impacts.length, hit.length);
    for (const [index, recipient] of hit.entries()) {
        const impact = impacts[index];
        assert.equal(impact.payload.projectile, launched.value);
        assert.equal(impact.payload.target, recipient.ref);
        assert.deepEqual(impact.payload.position, recipient.ref.get(prepared).position);
        assert.ok(state.events.indexOf(impact) < state.events.indexOf(damaged[index]));
    }
    near(damaged[1].amount, parameters.attributes.attack * 0.85 ** 2);
    for (const recipient of hit) {
        assert.ok(forHost(state, recipient.ref).some((e) => e.definition === sluggish));
    }
    assert.ok(!forHost(state, fifth.ref).some((e) => e.definition === sluggish));
});

test("CHA-Y uses unattenuated damage for ordinary and enhanced chains", () => {
    const parameters = resolve(
        {
            elite: 2,
            level: 70,
            potential: 1,
            trust: 100,
            skillIndex: 0,
            skillLevel: 10,
            module: { id: "uniequip_002_halo", level: 1 },
        },
        tables,
    );
    const source = placeOperator(battle(), create(parameters), [1, 1]);
    const first = target(source.state, [2, 1]);
    const second = target(first.state, [2.6, 1]);
    for (const [chain, scale] of [
        [parameters.chain, 1],
        [parameters.skill.chain, parameters.skill.scale],
    ]) {
        const shot = launch(chain, scale)(second.state, source.ref, first.ref, "HIT");
        const state = advanceUntil(shot.state, (s) => shot.value.get(s) === undefined, 20);
        const hits = state.events.filter((e) => e.type === "DAMAGE");
        assert.deepEqual(
            hits.map((e) => e.target),
            [first.ref, second.ref],
        );
        near(hits[1].amount, hits[0].amount);
    }
});

test("tracking speed and stop fallback belong to the fired projectile", () => {
    const configuration = {
        elite: 2,
        level: 70,
        potential: 1,
        trust: 100,
        skillIndex: 1,
        skillLevel: 10,
        module: null,
    };
    for (const [definition, speed, hitOnStop] of [
        [create(resolve(configuration, tables)), 8, true],
        [passenger(resolvePassenger(configuration, tables)), 15, false],
    ]) {
        const caster = placeOperator(battle(), definition, [1, 1]);
        const enemy = target(caster.state, [3, 1]);
        const released = advanceUntil(enemy.state, (s) => shots.all(s).some(() => true), 25);
        const moved = advanceTo(released, released.tick + 1);
        const [shot] = shots.all(moved);
        near(shot.position[0], 1 + speed / 30);
        const stopped = shots.remove(moved, shot.ref, "EXPLICIT");
        assert.equal(enemy.ref.get(stopped).vitality.health.hp < 10000, hitOnStop);
    }
});

test("CHA-X applies the longer slow and ten percent attenuation to ordinary chains", () => {
    const parameters = resolvePassenger(
        {
            elite: 2,
            level: 90,
            potential: 1,
            trust: 100,
            skillIndex: 1,
            skillLevel: 10,
            module: { id: "uniequip_002_pasngr", level: 1 },
        },
        tables,
    );
    const caster = placeOperator(battle(), passenger(parameters), [1, 1]);
    const a = target(caster.state, [3, 1]);
    const b = target(a.state, [4, 1]);
    const landed = advanceUntil(b.state, (s) => s.events.some((e) => e.type === "DAMAGE"), 25);
    const hits = landed.events.filter((e) => e.type === "DAMAGE");
    near(hits[1].amount, hits[0].amount * 0.9);
    assert.equal(
        forHost(landed, b.ref).find((e) => e.definition === sluggish).expiration.duration,
        24,
    );
});
