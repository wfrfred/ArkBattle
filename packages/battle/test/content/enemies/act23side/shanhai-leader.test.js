// Contract: [山海众头目与秘使](../../../../../../docs/content/enemies/act23side/shanhai-leader.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { invisibleImmunity } from "../../../../dist/core/effects/visibility.js";
import { cancelForUnit } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("an ambush survives revelation, is spent at startup and cannot recharge under invisibility immunity", () => {
    const enemy = spawnEnemy(battle(), "enemy_1299_ymkilr_2", "WALK", { destination: null });
    const block = state => target(state, [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const guard = block(enemy.state);
    const windup = advanceTo(guard.state, 5);
    assert.equal(guard.ref.get(advanceTo(windup, 20)).vitality.health.hp, 8000);
    const aborted = cancelForUnit(windup, enemy.ref, "INTERRUPT");
    assert.equal(guard.ref.get(advanceTo(aborted, 100)).vitality.health.hp, 9000);

    const released = remove(aborted, guard.ref, { reason: "RETREAT" });
    const revealed = install(released, enemy.ref, invisibleImmunity, effectInitial).state;
    for (const [state, expected] of [[released, 8000], [revealed, 9000]]) {
        const next = block(advanceTo(state, 120));
        assert.equal(next.ref.get(advanceTo(next.state, 150)).vitality.health.hp, expected);
    }
});
