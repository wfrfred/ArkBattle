// Contract: [Jet Canister](../../../../../../docs/content/enemies/act30side/jet-canister.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { remove } from "../../../../dist/core/unit/index.js";
import { isDisarmed, isCold } from "../../../../dist/core/effects/abnormal/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("the canister locks three hits into one cast, then disarms itself and can explode during downtime", () => {
    const enemy = spawnEnemy(battle(), "enemy_1385_winbom", "WALK", { destination: null });
    const ally = target(enemy.state, [2, 1], { side: { value: "ALLY" } });
    const fired = advanceTo(ally.state, 79);
    assert.equal(ally.ref.get(fired).vitality.health.hp, 8800);
    assert.equal(isDisarmed(fired, enemy.ref), false);
    const ended = advanceTo(fired, 121);
    assert.equal(isDisarmed(ended, enemy.ref), true);
    assert.equal(isDisarmed(advanceTo(ended, 211), enemy.ref), false);
    const dead = remove(ended, enemy.ref, { reason: "DEATH", killer: null });
    const blast = advanceTo(dead, 152);
    assert.equal(isCold(blast, ally.ref), true);
    assert.equal(ally.ref.get(blast).vitality.health.hp, 8400);
});
