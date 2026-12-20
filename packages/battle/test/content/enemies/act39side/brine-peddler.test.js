// Contract: [Brine Peddler](../../../../../../docs/content/enemies/act39side/brine-peddler.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { remove, setPosition, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("the barrel hits the current blocker once and its field remains after the carrier leaves", () => {
    const enemy = spawnEnemy(battle(), "enemy_10044_wintun", "WALK", { destination: null });
    const guard = state => target(state, [1.2, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const first = guard(enemy.state);
    const cast = advanceTo(first.state, 10);
    const next = guard(remove(cast, first.ref, { reason: "RETREAT" }));
    const hit = advanceTo(next.state, 30);
    assert.equal(next.ref.get(hit).vitality.health.hp, 7620);
    assert.equal(resolveSpeed(enemy.ref.get(hit)), 200);
    const follower = spawnEnemy(remove(hit, enemy.ref, { reason: "RETREAT" }), "enemy_1111_ucommd_2", "WALK", { destination: null });
    const active = advanceTo(follower.state, 50);
    assert.equal(resolveSpeed(follower.ref.get(active)), 200);
    const left = advanceTo(update(active, follower.ref, setPosition([5, 1])), 65);
    assert.equal(resolveSpeed(follower.ref.get(left)), 100);
    assert.equal(resolveSpeed(follower.ref.get(advanceTo(active, 330))), 100);
});
