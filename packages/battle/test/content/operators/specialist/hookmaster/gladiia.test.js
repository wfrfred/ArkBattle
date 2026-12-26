// Contract: [Gladiia](../../../../../../../docs/content/operators/specialist/hookmaster/gladiia.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    near,
    target,
} from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { isBound } from "../../../../../dist/core/effects/abnormal/index.js";
import { healFree } from "../../../../../dist/core/effects/protection/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { resolveBaseInterval } from "../../../../../dist/core/unit/capability/action/index.js";
import { shiftable } from "../../../../../dist/core/unit/capability/shifting/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { enemy, hp, pulls, setup } from "./scenario.js";

test("Waves regenerates heal-free hunters on the field and X2 broadens only physical and Arts protection", () => {
    for (const module of [null, { id: "uniequip_002_glady", level: 2 }]) {
        const { state, ref, p } = setup(0, { module });
        const ally = target(state, [0, 0], {
            side: { value: "ALLY" },
            tags: { groups: ["abyssal"], filters: [] },
        });
        const ordinary = target(ally.state, [5, 1]);
        const sea = target(ordinary.state, [6, 1], {
            tags: { groups: [], filters: ["seamonster"] },
        });
        const active = effects.install(sea.state, ally.ref, healFree, {
            source: ally.ref,
            scopes: [],
            expiration: { type: "INFINITE" },
            durable: false,
            resistable: false,
            enabled: true,
        }).state;
        const hit = (source, type) =>
            10000 -
            hp(
                damage(active, {
                    source,
                    target: ally.ref,
                    attackHit: null,
                    parameters: parameters(100, type),
                }).state,
                ally.ref,
            );
        near(hit(sea.ref, "PHYSICAL"), module ? 72 : 75);
        near(hit(ordinary.ref, "ARTS"), module ? 72 : 100);
        near(hit(sea.ref, "TRUE"), 100);
        near(resolveRecoverySpeed(active, ally.ref.get(active)), module ? 300 : 250);
        near(
            resolveRecoverySpeed(active, ref.get(active)),
            p.attributes.maxHp * (module ? 0.03 : 0.025),
        );
        const gone = remove(active, ref, { reason: "RETREAT" });
        near(resolveRecoverySpeed(gone, ally.ref.get(gone)), 0);
    }
});

test("S1 selects the farthest, uses current mass for Y3 and holds SP through the ending", () => {
    const { state, ref, p } = setup(0, {
        potential: 5,
        module: { id: "uniequip_003_glady", level: 3 },
    });
    const nearEnemy = enemy(state, [2, 1], 1);
    const far = enemy(nearEnemy.state, [4, 1], 4);
    const charged = skills.modify(far.state, ref, p.skill.sp.cost.default, false).state;
    const flying = advanceUntil(charged, (s) => projectiles.all(s).some(() => true), 15);
    const lighter = update(
        flying,
        far.ref,
        shiftable.setMassLevelContribution({
            id: "test/mass",
            group: null,
            value: [modifier({ addition: -1 })],
        }),
    );
    const linked = advanceUntil(lighter, (s) => pulls(s, far.ref).length > 0, 12);
    near(hp(linked, far.ref), 10000 - p.attributes.attack * 2.1 * 1.51);
    near(hp(linked, nearEnemy.ref), 10000);
    const returned = advanceUntil(linked, (s) => !projectiles.all(s).some(() => true), 32);
    const ending = advanceTo(returned, returned.tick + 34);
    assert.ok(ref.get(ending).skill.activation);
    assert.equal(ref.get(ending).skill.sp.value, 0);
    assert.equal(ref.get(advanceTo(ending, ending.tick + 1)).skill.activation, null);
});

test("S2 keeps both hooks in one round, including a five-second immovable link", () => {
    const { state, ref } = setup(1);
    const side = enemy(state, [3, 2], 4);
    const decoy = target(side.state, [2, 1]);
    const ally = target(decoy.state, [4, 0.5], {
        side: { value: "ALLY" },
        blocker: ref.get(state).definition.blocker,
    });
    const fixed = target(ally.state, [4, 1], { blockable: { volume: 1, restrictions: [] } });
    const active = chargeAndRequest(acquire(fixed.state, ally.ref, fixed.ref), ref, 25);
    const linked = advanceUntil(active, (s) => hp(s, fixed.ref) < 10000, 42);
    near(hp(linked, decoy.ref), 10000);
    assert.equal(resolveBaseInterval(ref.get(linked)), 81);
    assert.equal(pulls(linked, side.ref).length, 1);
    const single = advanceUntil(linked, (s) => !pulls(s, side.ref).length, 20);
    const paused = advanceTo(single, 160);
    assert.equal([...projectiles.all(paused)].length, 1);
    near(hp(paused, side.ref), hp(linked, side.ref));
    const resumed = advanceUntil(paused, (s) => hp(s, fixed.ref) < hp(linked, fixed.ref), 80);
    const ended = skills.cancel(resumed, ref.get(resumed).skill.activation.ref, "INTERRUPTED");
    assert.equal([...projectiles.all(ended)].length, 0);
    assert.equal(resolveBaseInterval(ref.get(ended)), 54);
    assert.deepEqual(ref.get(ended).range.tiles, ref.get(state).range.tiles);
});

test("S3 requires a target, keeps the original site after death, hits six times and gathers before returning", () => {
    const { state, ref, p } = setup(2, {
        skillLevel: 7,
        module: { id: "uniequip_003_glady", level: 1 },
    });
    const charged = skills.modify(state, ref, p.skill.sp.cost.default, false).state;
    assert.equal(skills.request(charged, ref.get(charged).skill.ref).value, false);
    const anchor = enemy(charged, [4, 1], 3);
    const air = target(anchor.state, [3, 2], { layer: { type: "AIR" } });
    const first = advanceTo(chargeAndRequest(air.state, ref, 0), 1);
    assert.ok(isBound(first, anchor.ref));
    assert.equal(pulls(first, anchor.ref)[0].maxForce, 2);
    const gone = remove(first, anchor.ref, { reason: "RETREAT" });
    const heavy = enemy(advanceTo(gone, 248), [4, 1], 7);
    const late = enemy(heavy.state, [4.4, 1], 3);
    const outer = enemy(late.state, [5.35, 1], 3);
    const gather = advanceTo(outer.state, 252);
    assert.equal(pulls(gather, late.ref)[0].maxForce, 10);
    assert.equal(pulls(gather, outer.ref).length, 0);
    const returning = advanceTo(gather, 261);
    assert.deepEqual(pulls(returning, late.ref)[0].point.position, [1.5, 1]);
    const seventh = advanceTo(returning, 271);
    assert.equal(pulls(seventh, outer.ref)[0].maxForce, 2);
    near(hp(seventh, outer.ref), 10000);
    near(hp(seventh, air.ref), 10000 - 6 * p.attributes.attack);
    assert.ok(ref.get(advanceTo(seventh, 291)).skill.activation);
    assert.equal(ref.get(seventh).skill.sp.value, 0);
    const ended = advanceUntil(seventh, (s) => !ref.get(s).skill.activation, 65);
    assert.equal([...projectiles.all(ended)].length, 0);
    assert.equal(pulls(ended, late.ref).length, 0);
    assert.equal(pulls(ended, outer.ref).length, 0);
    assert.ok(late.ref.get(ended).position[0] < 4);
});

test("Removing the caster during S3 releases all attachments and stops linked projectiles", () => {
    const { state, ref } = setup(2, { module: { id: "uniequip_002_glady", level: 3 } });
    const anchor = enemy(state, [4, 1], 3);
    const cast = advanceTo(chargeAndRequest(anchor.state, ref, 35), 3);
    assert.ok(isBound(cast, anchor.ref));
    const gone = remove(cast, ref, { reason: "RETREAT" });
    assert.equal([...projectiles.all(gone)].length, 0);
    assert.equal([...effects.forHost(gone, anchor.ref)].length, 0);
    assert.equal(pulls(gone, anchor.ref).length, 0);
});
