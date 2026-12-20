// Contract: [Field Army Shieldguard](../../../../../../docs/content/enemies/main-16/field-army-shieldguard.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Field Army Shieldguard ignores unmarked bystanders and uses Attack A on its blocker", () => {
    const enemy = spawnEnemy(battle(), "enemy_10124_uashld_2", "WALK", { destination: null });
    const ally = { side: { value: "ALLY" } };
    const bystander = target(enemy.state, [1.5, 1], ally);
    const idle = advanceTo(bystander.state, 60);
    assert.equal(bystander.ref.get(idle).vitality.health.hp, 10000);
    const guard = target(idle, [1, 1], {
        ...ally,
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const before = advanceTo(guard.state, 89);
    assert.equal(guard.ref.get(before).vitality.health.hp, 10000);
    const hit = advanceTo(before, 90);
    assert.equal(guard.ref.get(hit).vitality.health.hp, 9050);
});
