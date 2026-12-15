// Contract: [Degenbrecher](../../../../../../../docs/content/operators/guard/swordmaster/degenbrecher.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { targetFormula } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import {
    frozenImmunity, hasImmunity, isTrembling, stunImmunity, trembleImmunity,
} from "../../../../../dist/core/effects/abnormal/index.js";
import { isInvincible } from "../../../../../dist/core/effects/protection/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { setRestriction } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { shiftable } from "../../../../../dist/core/unit/capability/shifting/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove, setPosition, update } from "../../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, target } from "../../../../helpers/scenario.js";
import { accuracy, movable, observe, setupDegenbrecher } from "./scenario.js";

const blockable = { volume: 1, restrictions: [] };

test("a failed hit still inflicts tremble and immunity retains the talent multiplier without penetration", () => {
    const { state, ref, p } = setupDegenbrecher(0);
    const victim = target(state, [2, 1], { vitality: vitality(10000, { defense: attribute(400) }) });
    const failed = observe(accuracy(victim.state, ref, 0), 14);
    assert.equal(failed.hits[0].amount, 0);
    assert.ok(isTrembling(failed.state, victim.ref));

    const immune = effects.install(victim.state, victim.ref, trembleImmunity, {
        source: null, scopes: [], enabled: true, durable: false, resistable: false, expiration: { type: "INFINITE" },
    });
    const normal = observe(immune.state, 14);
    near(normal.hits[0].amount, p.attributes.attack * 1.6 - 400);
    assert.equal(isTrembling(normal.state, victim.ref), false);
});

test("S1 reaches behind when charged and chooses again after the first swing kills its target", () => {
    const { state, ref } = setupDegenbrecher(0);
    const first = target(state, [0, 1], { vitality: vitality(1) });
    const charged = skills.modify(first.state, ref, 3, false).state;
    const hit = advanceUntil(charged, s => !first.ref.get(s), 16);
    const second = target(hit, [0, 2]);
    const result = observe(second.state, 30);
    assert.deepEqual(result.hits.map(event => event.targetUnitId), [second.ref.id]);
    assert.equal(ref.get(result.state).skill.activation, null);
});

test("S2 fixes the count at attachment using any blocker and ignores source hit rate", () => {
    const { state, ref } = setupDegenbrecher(1, null, 5);
    const ally = target(state, [2, 2], {
        side: { value: "ALLY" }, blocker: ref.get(state).definition.blocker,
    });
    const held = target(ally.state, [2, 2], { blockable, vitality: vitality(50000) });
    const free = target(held.state, [2, 1], { vitality: vitality(50000) });
    const ready = acquire(free.state, ally.ref, held.ref);
    const cast = chargeAndRequest(accuracy(ready, ref, 0), ref, 2);
    const first = advanceUntil(cast, s => s.events.some(e => e.type === "DAMAGE"), 15);
    assert.ok(first.events.filter(e => e.type === "DAMAGE").every(e => e.amount > 0));
    const gone = remove(first, ally.ref, { reason: "SCRIPT" });
    const rest = observe(update(gone, held.ref, setPosition([6, 1])), 30);
    assert.deepEqual(rest.hits.map(e => e.targetUnitId), [held.ref.id, free.ref.id, held.ref.id]);
    assert.ok(isTrembling(rest.state, held.ref));
});

test("S3 protects only the ten slashes and sends three zero-scale requests even inside the stop radius", () => {
    const { state, ref } = setupDegenbrecher(2, null, 2);
    const requests = [];
    const hooks = Hooks.empty().set(targetFormula, {
        id: "test/harpoon", priority: 0,
        invoke(battle, { request }, value) {
            requests.push([request.applyWay, request.attackHit, request.parameters.attack.multiplier]);
            return {
                state: battle,
                value: { ...value, attack: { ...value.attack, addition: 10 } },
            };
        },
    });
    const victim = movable(state, [1.5, 1], 1, { hooks, layer: { type: "AIR" }, vitality: vitality(100000) });
    const begin = chargeAndRequest(accuracy(victim.state, ref, 0.5), ref, 10);
    assert.equal(isInvincible(begin, ref), false);
    assert.equal(ref.get(begin).skill.sp.value, 30);
    const loop = observe(begin, 99);
    assert.ok(isInvincible(loop.state, ref));
    assert.ok(hasImmunity(loop.state, ref, stunImmunity));
    assert.ok(hasImmunity(loop.state, ref, frozenImmunity));
    assert.ok(isTrembling(loop.state, victim.ref));
    assert.equal(shiftable.isUnbalanced(victim.ref.get(loop.state)), false);
    assert.equal(loop.hits.filter(hit => hit.amount === 10).length, 3);
    const end = observe(accuracy(loop.state, ref, 0), 20);
    assert.equal(isInvincible(end.state, ref), false);
    assert.equal(hasImmunity(end.state, ref, stunImmunity), false);
    assert.ok(ref.get(end.state).skill.activation);
    assert.deepEqual(requests.filter(([way]) => way === "MELEE"), Array(10).fill(["MELEE", "HIT_FAILED", 2.35]));
    assert.deepEqual(requests.filter(([way]) => way === "RANGED"), [
        ...Array(3).fill(["RANGED", "HIT", 0]), ["RANGED", "HIT_FAILED", 3.3],
    ]);
});

test("S3 pulls distant targets independently of damage, then reacquires for the stronger final link", () => {
    const { state, ref } = setupDegenbrecher(2);
    const first = movable(state, [3, 1], 1, { vitality: vitality(100000) });
    const loop = advanceTo(chargeAndRequest(first.state, ref, 10), 100);
    assert.ok(first.ref.get(loop).position[0] < 2);
    const late = movable(loop, [3, 1], 4);
    const tail = observe(late.state, 30);
    assert.ok(late.ref.get(tail.state).position[0] < 3);
    assert.equal(tail.hits.filter(hit => hit.targetUnitId === late.ref.id).length, 1);
});

test("Y3 first contact persists through reentry while acquiring a block grants a separate tremble", () => {
    const { state, ref, p } = setupDegenbrecher(1, { id: "uniequip_003_blkkgt", level: 3 });
    const quiet = update(state, ref, setRestriction({
        id: "test/no-attacks", group: null, value: { allows: () => false },
    }));
    const victim = target(quiet, [2, 1], { blockable });
    const start = step(victim.state, []);
    near(resolveAttack(start, ref.get(start)), p.attributes.attack * 1.08);
    assert.ok(isTrembling(start, victim.ref));
    const left = advanceTo(update(start, victim.ref, setPosition([5, 1])), 185);
    const back = step(update(left, victim.ref, setPosition([2, 1])), []);
    assert.equal(isTrembling(back, victim.ref), false);
    const blocked = acquire(update(back, victim.ref, setPosition([1.5, 1])), ref, victim.ref);
    assert.ok(isTrembling(blocked, victim.ref));
});
