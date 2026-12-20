// Contract: [Avenger](../../../../../../docs/content/enemies/initial/avenger.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "../../../../dist/core/battle/index.js";
import { applyAdjustment } from "../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";

test("Avenger doubles attack at exactly half HP and loses the bonus when healed above it", () => {
    const enemy = spawnEnemy(battle(), "enemy_1025_reveng", "WALK");
    function adjust(state, delta) {
        const request = { target: enemy.ref, source: null, killer: null, delta };
        return step(applyAdjustment(state, request).state, []);
    }

    const half = adjust(enemy.state, -2500);
    assert.equal(resolveAttack(half, enemy.ref.get(half)), 600);
    const healed = adjust(half, 1);
    assert.equal(resolveAttack(healed, enemy.ref.get(healed)), 300);
});
