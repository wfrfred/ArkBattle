// Contract: [Pathfinder Messenger](../../../../../../docs/content/enemies/act16side/pathfinder-messenger.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isDisarmed, isSilenced } from "../../../../dist/core/effects/abnormal/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("a second Pathfinder Messenger prefers an unmarked target and applies both flags", () => {
    const spawn = state => spawnEnemy(state, "enemy_1219_mtrbty", "WALK", { destination: null });
    const ally = { side: { value: "ALLY" } };
    const first = target(spawn(battle()).state, [2, 1], ally);
    const other = target(first.state, [1, 2], ally);
    const hit = advanceTo(other.state, 20);
    assert.equal(isDisarmed(hit, first.ref), true);
    assert.equal(isSilenced(hit, first.ref), true);
    const second = advanceTo(spawn(hit).state, 40);
    assert.equal(first.ref.get(second).vitality.health.hp, 9100);
    assert.equal(other.ref.get(second).vitality.health.hp, 9100);
    assert.equal(isDisarmed(second, other.ref), true);
    const expired = advanceTo(second, 470);
    assert.equal(isSilenced(expired, first.ref), false);
    assert.equal(isDisarmed(expired, first.ref), false);
    assert.equal(isSilenced(expired, other.ref), true);
});
