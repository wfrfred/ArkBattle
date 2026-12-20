// Contract: [迷路的巨像](../../../../../../docs/content/enemies/act12d6/lost-colossus.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { isStunned } from "../../../../dist/core/effects/abnormal/index.js";
import { all } from "../../../../dist/core/projectile/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { attribute } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

test("a stone hits the nearest unstunned ally regardless of taunt and skips it next cast", () => {
    const giant = spawnEnemy(battle(), "enemy_2003_rockman", "WALK", { destination: null });
    const near = target(giant.state, [2, 1], { side: { value: "ALLY" }, layer: { type: "AIR" } });
    const far = target(near.state, [3, 1], {
        side: { value: "ALLY" },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(1, -2, 2), restrictions: [] },
    });
    const launched = advanceUntil(far.state, state => all(state).some(() => true), 425);
    assert.equal(launched.tick, 423);
    assert.equal(near.ref.get(launched).vitality.health.hp, 10000);
    assert.equal(isStunned(launched, near.ref), false);
    const hit = advanceUntil(launched, state => isStunned(state, near.ref), 5);
    assert.equal(near.ref.get(hit).vitality.health.hp, 8950);
    const second = advanceUntil(hit, state => isStunned(state, far.ref), 470);
    assert.equal(isStunned(second, near.ref), true);
    assert.equal(isStunned(advanceTo(second, hit.tick + 749), near.ref), true);
    assert.equal(isStunned(advanceTo(second, hit.tick + 750), near.ref), false);
});

test("the colossus strikes its blocker during the initial stone cooldown", () => {
    const guard = target(battle(), [1, 1], {
        side: { value: "ALLY" },
        blocker: { capacity: 1, rule: blocker.ground, calculateOffset, restrictions: [] },
    });
    const giant = spawnEnemy(guard.state, "enemy_2003_rockman", "WALK", { destination: null });
    assert.equal(guard.ref.get(advanceTo(giant.state, 90)).vitality.health.hp, 8500);
});
