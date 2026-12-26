// Contract: [Hookmaster](../../../../../../../docs/content/operators/specialist/hookmaster/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
    advanceTo,
    advanceUntil,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import {
    apply,
    stop,
} from "../../../../../dist/content/operators/specialist/hookmaster/traction.js";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { enemy, hp, pulls, setup } from "./scenario.js";

test("A blocked enemy behind the operator takes priority over a ranged target, including for S1", () => {
    const { state, ref, p } = setup(0);
    const air = target(state, [4, 1], { layer: { type: "AIR" } });
    const held = target(air.state, [0.4, 1], { blockable: { volume: 1, restrictions: [] } });
    const blocked = acquire(held.state, ref, held.ref);
    const flight = advanceUntil(blocked, (s) => projectiles.all(s).some(() => true), 20);
    near(hp(flight, held.ref), 10000);
    const hit = advanceTo(flight, flight.tick + 3);
    near(hp(hit, held.ref), 10000 - p.attributes.attack);
    near(hp(hit, air.ref), 10000);
    const charged = skills.modify(blocked, ref, p.skill.sp.cost.default, false).state;
    const linked = advanceTo(charged, 16);
    near(hp(linked, held.ref), 10000 - p.attributes.attack * 2.1);
    near(hp(linked, air.ref), 10000);
});

test("X deals Arts damage for actual travel only while its successful pull lasts", () => {
    const { state, ref, p } = setup(0, { module: { id: "uniequip_002_glady", level: 1 } });
    const victim = enemy(state, [4, 1], 3);
    const charged = skills.modify(victim.state, ref, p.skill.sp.cost.default, false).state;
    const linked = advanceUntil(charged, (s) => pulls(s, victim.ref).length === 1, 25);
    const hit = 10000 - p.attributes.attack * 2.1 * 1.3;
    near(hp(linked, victim.ref), hit);
    const bleed = advanceUntil(linked, (s) => s.events.some((e) => e.damageType === "ARTS"), 4);
    const finished = advanceUntil(bleed, (s) => !projectiles.all(s).some(() => true), 31);
    const distance = 4 - victim.ref.get(finished).position[0];
    assert.ok(distance > 1);
    near(hp(finished, victim.ref), hit - 800 * distance);
    assert.equal(
        effects.forHost(finished, victim.ref).some((e) => e.definition.id === "hookmaster/rupture"),
        false,
    );
    near(hp(advanceTo(finished, finished.tick + 10), victim.ref), hp(finished, victim.ref));
});

test("Y changes only the projectile force and its duration beyond 2.5 tiles", () => {
    const { state, ref, p } = setup(0, {
        skillLevel: 7,
        module: { id: "uniequip_003_glady", level: 1 },
    });
    for (const [x, force, ticks] of [
        [3.5, 2, 15],
        [3.6, 10, 30],
    ]) {
        const victim = enemy(state, [x, 1], 3);
        const charged = skills.modify(victim.state, ref, p.skill.sp.cost.default, false).state;
        const hit = advanceUntil(charged, (s) => pulls(s, victim.ref).length === 1, 25);
        const [link] = pulls(hit, victim.ref);
        assert.equal(link.maxForce, force);
        const ended = advanceUntil(hit, (s) => !link.ref.get(s), ticks + 1);
        assert.equal(ended.tick - hit.tick, ticks);
    }
});

test("X needs a successful pull, keeps one wound across sources and clears it when either ends", () => {
    const { state, ref, p } = setup(1, { module: { id: "uniequip_002_glady", level: 1 } });
    const other = placeOperator(state, ref.get(state).definition, [2, 2]);
    const victim = enemy(other.state, [4, 1], 3);
    const wounds = (s) =>
        [...effects.forHost(s, victim.ref)].filter((e) => e.definition.id === "hookmaster/rupture");
    const drag = (s, source, forceLevel) =>
        apply(s, source, victim.ref, p.module, {
            scope: source,
            point: { type: "FIXED", position: [1.5, 1] },
            forceLevel,
            brake: "ONCE",
            nearStop: [],
        });
    const failed = drag(victim.state, ref, 0);
    assert.equal(wounds(failed.state).length, 0);
    const first = drag(failed.state, ref, 2);
    const second = drag(first.state, other.ref, 2);
    assert.deepEqual(
        wounds(second.state).map((e) => e.source),
        [ref],
    );
    const ended = stop(second.state, second.value, p.module);
    assert.equal(wounds(ended).length, 0);
    assert.ok(first.value.get(ended));
});
