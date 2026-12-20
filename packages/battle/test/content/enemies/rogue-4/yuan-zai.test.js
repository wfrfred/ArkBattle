// Contract: [Yuan Zai](../../../../../../docs/content/enemies/rogue-4/yuan-zai.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { setPosition, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";

test("Yuan Zai faces the larger crowd, checks the current source column, and stops to perform while walking backwards", () => {
    const enemy = spawnEnemy(battle([], { columns: 22 }), "enemy_2085_skzjxd", "WALK", {
        destination: [20, 1],
    });
    const ally = { side: { value: "ALLY" } };
    const right = target(enemy.state, [18, 1], ally);
    const left = target(right.state, [0, 1], ally);
    const source = target(left.state, [0, 2], ally);
    const turned = advanceTo(source.state, 10);
    assert.equal(enemy.ref.get(turned).facing.direction, "LEFT");
    const request = createRequest({
        source: source.ref, target: enemy.ref, applyWay: "RANGED", attackHit: null,
        parameters: { type: "PHYSICAL", attack: { power: 1000 } },
    });
    near(deal(turned, request).value.received.amount, 200);
    const same = update(turned, source.ref, setPosition([0.8, 2]));
    near(deal(same, request).value.received.amount, 1000);
    const performing = advanceTo(turned, 910);
    const position = enemy.ref.get(performing).position;
    assert.deepEqual(enemy.ref.get(advanceTo(performing, 1024)).position, position);
    assert.ok(enemy.ref.get(advanceTo(performing, 1027)).position[0] > position[0]);
});
