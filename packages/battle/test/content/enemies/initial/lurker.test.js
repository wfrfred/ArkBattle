// Contract: [Lurker](../../../../../../docs/content/enemies/initial/lurker.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { step } from "../../../../dist/core/battle/index.js";
import { damage } from "../../../../dist/core/battle/targeting/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

test("a Lurker's strike after release restarts the full three seconds of exposure", () => {
    const guard = target(battle(), [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const lurker = spawnEnemy(guard.state, "enemy_1009_lurker", "WALK", { level: 1 });
    const visible = state => damage(guard.ref.get(state))(state)(lurker.ref.get(state));

    const released = update(advanceTo(lurker.state, 5), guard.ref, blocker.setRestriction({
        id: "release", group: null, value: { allows: () => false },
    }));
    assert.equal(lurker.ref.get(released).blockable.relation, null);
    const hit = advanceUntil(released, state => guard.ref.get(state).vitality.health.hp < 10000, 15);
    const beforeRecovery = advanceTo(hit, hit.tick - 1 + 90);
    assert.equal(visible(beforeRecovery), true);
    assert.equal(visible(step(beforeRecovery, [])), false);
});
