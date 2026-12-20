// Contract: [Mutant Rock Spider](../../../../../../docs/content/enemies/act17d0/mutant-rock-spider.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionAttributes } from "../../../../dist/content/common/capabilities.js";
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker, blockable } from "../../../../dist/core/unit/capability/blocking/index.js";
import { all, remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";

test("three tumors emerge from the alpha spider and only the last unblock restores attack speed", () => {
    const spider = spawnEnemy(battle(), "enemy_1132_sarchn_2", "WALK", { destination: null });
    const born = advanceTo(remove(spider.state, spider.ref, { reason: "DEATH", killer: null }), 7);
    const tumors = all(born).toArray();
    assert.equal(tumors.length, 3);
    assert.ok(tumors.every((unit) => unit.definition.id === "enemy_1138_tumor"));
    const guard = target(born, [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 2, rule: blocker.ground, restrictions: [] },
        action: { ...actionAttributes(200, 1), engagementAttack: null, definitions: [] },
    });
    const one = acquire(guard.state, guard.ref, tumors[0].ref);
    const two = acquire(one, guard.ref, tumors[1].ref);
    near(resolveSpeed(guard.ref.get(two)), 40);
    const remaining = blockable.release(two, tumors[1].ref);
    near(resolveSpeed(guard.ref.get(remaining)), 40);
    const free = blockable.release(remaining, tumors[0].ref);
    assert.equal(resolveSpeed(guard.ref.get(free)), 200);
});
