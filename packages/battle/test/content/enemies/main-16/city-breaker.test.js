// Contract: [City Breaker](../../../../../../docs/content/enemies/main-16/city-breaker.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { all } from "../../../../dist/core/projectile/index.js";
import { stun } from "../../../../dist/core/effects/abnormal/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { effectInitial } from "../../../helpers/effect.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("City Breaker distributes its three delayed missiles and preserves launched shots when stunned", () => {
    const enemy = spawnEnemy(battle(), "enemy_10123_uareap", "WALK", { destination: null });
    const ally = { side: { value: "ALLY" } };
    const right = target(enemy.state, [2, 1], ally);
    const top = target(right.state, [1, 2], ally);
    const bottom = target(top.state, [1, 0], ally);
    const salvo = advanceTo(bottom.state, 203);
    assert.equal(all(salvo).toArray().length, 3);
    const interrupted = install(salvo, enemy.ref, stun, effectInitial).state;
    const impact = advanceTo(interrupted, 223);
    for (const unit of [right, top, bottom]) {
        assert.equal(
            unit.ref.get(salvo).vitality.health.hp - unit.ref.get(impact).vitality.health.hp,
            560,
        );
    }
});
