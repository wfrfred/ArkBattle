// Contract: [Simulated Shadow](../../../../../../docs/content/enemies/act3autochess/simulated-shadow.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("overlapping Shadow auras remove one point of opposing block capacity until both leave", () => {
    const guard = target(battle(), [2.5, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 2, rule: blocker.ground, restrictions: [] },
    });
    const first = spawnEnemy(guard.state, "enemy_9034_acblk", "WALK");
    const second = spawnEnemy(first.state, "enemy_9034_acblk", "WALK");
    const capacity = state => {
        const self = guard.ref.get(state);
        return blocker.resolveCapacity(self.definition.blocker, self.blocker);
    };
    const active = advanceTo(second.state, 2);
    assert.equal(capacity(active), 1);
    const one = remove(active, second.ref, { reason: "EXIT" });
    assert.equal(capacity(one), 1);
    assert.equal(capacity(remove(one, first.ref, { reason: "EXIT" })), 2);
});
