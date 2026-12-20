// Contract: [Sankta Leviathan](../../../../../../docs/content/enemies/act42side/sankta-leviathan.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionAttributes } from "../../../../dist/content/common/capabilities.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Roar samples global ground targets on the Skill event and cools down after casting", () => {
    const enemy = spawnEnemy(battle(), "enemy_10085_hllevi_2", "FLY", { destination: null });
    const ally = {
        side: { value: "ALLY" },
        action: { ...actionAttributes(100, 1), engagementAttack: null, definitions: [] },
    };
    const ground = target(advanceTo(enemy.state, 615), [7, 1], ally);
    const air = target(ground.state, [2, 1], { ...ally, layer: { type: "AIR" } });
    const speed = state => resolveSpeed(ground.ref.get(state));
    const before = advanceTo(air.state, 629);
    assert.equal(speed(before), 100);
    const first = advanceTo(before, 631);
    assert.equal(speed(first), 70);
    assert.equal(resolveSpeed(air.ref.get(first)), 100);
    const expired = advanceTo(first, 1082);
    assert.equal(speed(expired), 100);
    const next = advanceTo(expired, 1870);
    assert.equal(speed(next), 100);
    assert.equal(speed(advanceTo(next, 1897)), 70);
});
