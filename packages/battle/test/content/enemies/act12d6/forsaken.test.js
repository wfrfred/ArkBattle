// Contract: [“遗弃者”](../../../../../../docs/content/enemies/act12d6/forsaken.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import * as projectiles from "../../../../dist/core/projectile/index.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, near, target } from "../../../helpers/scenario.js";

function encounter() {
    const enemy = spawnEnemy(battle(), "enemy_2005_axetro", "WALK", { destination: null });
    const ally = target(enemy.state, [3, 1], { side: { value: "ALLY" }, vitality: vitality(100000) });
    return { enemy: enemy.ref, ally: ally.ref, state: ally.state };
}

test("an eliminated axe gives no bonus; a landed axe empowers the following melee strike", () => {
    const { enemy, state } = encounter();
    const launched = advanceTo(state, 26);
    const [axe] = projectiles.all(launched);
    const cleared = projectiles.remove(launched, projectiles.ref(axe), "ELIMINATED");
    assert.equal(resolveSpeed(enemy.get(advanceTo(cleared, 50))), 100);
    const guard = target(advanceTo(launched, 50), [1, 1], {
        side: { value: "ALLY" },
        blocker: { capacity: 1, rule: blocker.ground, calculateOffset, restrictions: [] },
    });
    const hit = advanceTo(guard.state, 70);
    assert.equal(guard.ref.get(hit).vitality.health.hp, 9465);
    assert.equal(resolveSpeed(enemy.get(hit)), 110);
});

test("four seconds out of battle start after losing the target, not at the last hit", () => {
    const { enemy, ally, state } = encounter();
    const idle = remove(advanceTo(state, 75), ally, { reason: "DEATH", killer: null });
    const before = advanceTo(idle, 194);
    near(resolveAttack(before, enemy.get(before)), 535);
    const after = advanceTo(before, 195);
    assert.equal(resolveAttack(after, enemy.get(after)), 500);
    assert.equal(resolveSpeed(enemy.get(after)), 100);
});

test("continued damage caps both bonuses at 28 stacks", () => {
    const { enemy, ally, state } = encounter();
    const capped = advanceUntil(state, current => resolveSpeed(enemy.get(current)) === 240, 2700);
    const next = advanceUntil(capped, current => ally.get(current).vitality.health.hp < ally.get(capped).vitality.health.hp, 95);
    near(resolveAttack(next, enemy.get(next)), 1480);
    assert.equal(resolveSpeed(enemy.get(next)), 240);
});

test("re-entering attack before the timeout preserves stacks through the next windup", () => {
    const { enemy, ally, state } = encounter();
    const idle = remove(advanceTo(state, 75), ally, { reason: "DEATH", killer: null });
    const replacement = target(advanceTo(idle, 190), [3, 1], { side: { value: "ALLY" } });
    const hit = advanceTo(replacement.state, 225);
    assert.equal(replacement.ref.get(hit).vitality.health.hp, 9465);
    assert.equal(resolveSpeed(enemy.get(hit)), 110);
});
