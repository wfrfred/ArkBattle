// Contract: [Bounty Hunter Knight](../../../../../../docs/content/enemies/act33side/bounty-hunter-knight.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { create as modifier } from "../../../../dist/core/common/modifier.js";
import { update } from "../../../../dist/core/unit/index.js";
import { setHitRateContribution } from "../../../../dist/core/unit/capability/offense/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target, near } from "../../../helpers/scenario.js";

test("the Knight samples current speed on the first strike and spends the charge only once", () => {
    const knight = spawnEnemy(battle(), "enemy_1413_mmstck", "WALK");
    const moving = advanceTo(knight.state, 37);
    const guard = target(moving, knight.ref.get(moving).position, {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const held = acquire(guard.state, guard.ref, knight.ref);
    const hits = state => state.events.filter(event => event.type === "DAMAGE");
    const first = advanceUntil(held, state => hits(state).length > 0, 20);
    assert.deepEqual(hits(first).map(event => event.damageType), ["ARTS", "ARTS"]);
    const miss = update(held, knight.ref, setHitRateContribution("ARTS", {
        id: "miss", group: null, value: [modifier({ addition: -1 })],
    }));
    assert.equal(guard.ref.get(advanceTo(miss, first.tick)).vitality.health.hp, 10000);
    near(hits(first)[1].amount, 550 * 0.25 * (1 + 3 * 0.5));
    const second = advanceUntil(first, state => hits(state).length > 0, 125);
    assert.deepEqual(hits(second).map(event => event.amount), [400]);
});
