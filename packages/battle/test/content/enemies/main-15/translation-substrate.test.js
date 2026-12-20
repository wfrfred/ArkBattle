// Contract: [translation-substrate](../../../../../../docs/content/enemies/main-15/translation-substrate.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { isBlockFree, isStunned, stun } from "../../../../dist/core/effects/abnormal/index.js";
import { isInvincible } from "../../../../dist/core/effects/protection/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

const id = "enemy_10081_mpplai";
function hit(state, receiver, type, power = 2000) {
    return deal(state, createRequest({
        source: null, target: receiver, attackHit: null, applyWay: "RANGED",
        parameters: { type, attack: { power } },
    })).state;
}

test("the substrate cancels damage while counting physical and Arts hits separately", () => {
    const base = spawnEnemy(battle(), id, "WALK", { destination: null });
    let state = hit(base.state, base.ref, "TRUE");
    for (const type of ["PHYSICAL", "ARTS", "PHYSICAL", "ARTS", "PHYSICAL", "ARTS"]) {
        state = hit(state, base.ref, type);
    }
    assert.equal(base.ref.get(state).vitality.health.hp, 2500);
    assert.equal(isInvincible(state, base.ref), false);
    state = hit(state, base.ref, "PHYSICAL");
    assert.ok(isInvincible(state, base.ref));
    state = install(state, base.ref, stun, effectInitial).state;
    assert.equal(isStunned(state, base.ref), false);
    state = advanceTo(hit(state, base.ref, "ARTS"), 61);
    assert.equal(isInvincible(state, base.ref), false);
    assert.equal(base.ref.get(state).vitality.health.hp, 6500);
    assert.equal(resolveAttack(state, base.ref.get(state)), 600);
    state = hit(state, base.ref, "TRUE", 3250);
    assert.equal(resolveAttack(state, base.ref.get(state)), 1200);
});

test("four Arts hits unlock the caster's ranged attack after the transition", () => {
    const ally = target(battle(), [3, 1], { side: { value: "ALLY" } });
    const base = spawnEnemy(ally.state, id, "WALK", { destination: null });
    let state = base.state;
    for (let i = 0; i < 4; i++) state = hit(state, base.ref, "ARTS");
    const before = advanceTo(state, 59);
    assert.equal(ally.ref.get(before).vitality.health.hp, 10000);
    const after = advanceUntil(before, s => s.events.some(e => e.type === "DAMAGE"), 50);
    assert.equal(after.events.find(e => e.type === "DAMAGE").damageType, "ARTS");
    assert.equal(ally.ref.get(after).vitality.health.hp, 9600);
});

test("blocking first produces a non-attacking ghost that releases its blocker", () => {
    const guard = target(battle(), [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const base = spawnEnemy(guard.state, id, "WALK", { destination: null });
    const after = advanceTo(base.state, 100);
    assert.ok(isBlockFree(after, base.ref));
    assert.equal(base.ref.get(after).blockable.relation, null);
    assert.equal(guard.ref.get(after).vitality.health.hp, 10000);
    assert.equal(base.ref.get(hit(after, base.ref, "TRUE")).vitality.health.hp, 500);
});
