// Contract: [Wind Instrumentalist](../../../../../../docs/content/enemies/act29side/wind-instrumentalist.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

test("Wind Instrumentalist spends its unblocked attack bonus on the first strike only", () => {
    const enemy = spawnEnemy(battle(), "enemy_1375_ltnclr", "WALK", { destination: null });
    const guard = target(advanceTo(enemy.state, 30), [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const first = advanceUntil(guard.state, state => guard.ref.get(state).vitality.health.hp < 10000, 35);
    assert.equal(guard.ref.get(first).vitality.health.hp, 9440);
    const recovered = advanceTo(first, first.tick + 75);
    assert.equal(resolveAttack(recovered, enemy.ref.get(recovered)), 500);
});
