// Contract: [Guilty Designer](../../../../../../docs/content/enemies/act43side/guilty-designer.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acquire, calculateOffset, release } from "../../../../dist/core/battle/blocking/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { setPosition, update } from "../../../../dist/core/unit/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Guilty Designer damages only the actual blocker after a full second of engagement", () => {
    const guard = target(battle(), [1, 1], {
        side: { value: "ALLY" }, elemental: elemental(allyBursts),
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const enemy = spawnEnemy(guard.state, "enemy_10097_crshd", "WALK");
    const blocked = acquire(enemy.state, guard.ref, enemy.ref);
    const before = advanceTo(blocked, 30);
    assert.equal(guard.ref.get(before).elemental.ep.NEURAL, 1000);
    const hit = advanceTo(before, 31);
    assert.equal(guard.ref.get(hit).elemental.ep.NEURAL, 940);
    assert.equal(guard.ref.get(hit).vitality.health.hp, 10000);
    const freed = release(hit, [enemy.ref.get(hit).blockable.relation]);
    const moved = update(freed, guard.ref, setPosition([7, 1]));
    assert.equal(guard.ref.get(advanceTo(moved, 62)).elemental.ep.NEURAL, 940);
});
