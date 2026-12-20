// Contract: [Wind Listener](../../../../../../docs/content/enemies/rogue-6/wind-listener.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { target } from "../../../helpers/scenario.js";

test("the hunter ignores same-tile destinations then blinks toward the source and starts cooldown", () => {
    const hunter = spawnEnemy(battle(), "enemy_2135_shkrbt", "WALK");
    const near = target(hunter.state, [2, 1], { side: { value: "ALLY" } });
    const far = target(near.state, [5, 1], { side: { value: "ALLY" } });
    const hit = (state, source) => deal(state, createRequest({
        source, target: hunter.ref, attackHit: null, applyWay: "RANGED",
        parameters: { type: "TRUE", attack: { power: 100 } },
    })).state;
    const initial = hit(far.state, near.ref);
    const moved = hit(initial, far.ref);
    assert.deepEqual(hunter.ref.get(moved).position, [4, 1]);
    const cooling = hit(moved, near.ref);
    assert.deepEqual(hunter.ref.get(cooling).position, [4, 1]);
    assert.equal(hunter.ref.get(cooling).vitality.health.hp, 14700);
});
