// Contract: [Imperial Armor](../../../../../../docs/content/enemies/act37side/imperial-armor.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { setPosition, update } from "../../../../dist/core/unit/index.js";
import { vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

const ally = { side: { value: "ALLY" } };

test("Appear keeps the original center and compares current HP again for each of eight hits", () => {
    const enemy = spawnEnemy(battle(), "enemy_10027_vtsk", "WALK", { destination: null });
    const center = target(enemy.state, [5, 1], { ...ally, vitality: vitality(11000) });
    const edge = target(center.state, [6, 2], ally);
    const first = advanceTo(edge.state, 41);
    assert.equal(center.ref.get(first).vitality.health.hp, 9980);
    const second = advanceTo(first, 57);
    assert.equal(edge.ref.get(second).vitality.health.hp, 8980);
    const moved = update(second, center.ref, setPosition([2, 1]));
    const done = advanceTo(moved, 180);
    assert.equal(center.ref.get(done).vitality.health.hp, 9980);
    assert.equal(edge.ref.get(done).vitality.health.hp, 2860);
});

test("MultiCombat takes its own initial cooldown even during an ordinary melee period", () => {
    const enemy = spawnEnemy(battle(), "enemy_10027_vtsk", "WALK", { destination: null });
    const guard = target(enemy.state, [1, 1], {
        ...ally, vitality: vitality(30000),
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const charging = advanceTo(guard.state, 391);
    assert.equal(guard.ref.get(charging).vitality.health.hp, 30000 - 9 * 1020);
    const done = advanceTo(charging, 398);
    assert.equal(guard.ref.get(done).vitality.health.hp, 30000 - 12 * 1020);
});
