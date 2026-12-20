// Contract: [Frontline Pusher](../../../../../../docs/content/enemies/act32side/frontline-pusher.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { cancelForUnit } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Frontline Pusher keeps a cancelled windup, spends through prevention and rearms on release from block", () => {
    const enemy = spawnEnemy(battle(), "enemy_1406_chghmr", "WALK", { destination: null });
    const block = state => target(state, [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const attack = state => resolveAttack(state, enemy.ref.get(state));
    const guard = block(enemy.state);
    const windup = advanceTo(guard.state, 58);
    assert.equal(attack(windup), 2430);
    const cancelled = cancelForUnit(windup, enemy.ref, "INTERRUPTED");
    assert.equal(attack(cancelled), 1350);
    assert.equal(attack(advanceTo(cancelled, 153)), 2430);

    const protectedGuard = install(windup, guard.ref, blockOnce(), effectInitial).state;
    const spent = advanceTo(protectedGuard, 86);
    assert.equal(guard.ref.get(spent).vitality.health.hp, 10000);
    assert.equal(attack(advanceTo(spent, 153)), 1350);
    const next = block(remove(spent, guard.ref, { reason: "RETREAT" }));
    assert.equal(attack(advanceTo(next.state, 153)), 2430);
});
