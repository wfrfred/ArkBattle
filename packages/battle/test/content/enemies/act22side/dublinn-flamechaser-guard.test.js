// Contract: [Dublinn Flamechaser Guard](../../../../../../docs/content/enemies/act22side/dublinn-flamechaser-guard.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";
import { damage, parameters } from "../../../helpers/vitality.js";

test("Flamechaser Guard survives nine ember hits and resumes ordinary combat on the same route", () => {
    const enemy = spawnEnemy(battle(), "enemy_1292_duskld", "WALK", { destination: null });
    const ally = target(enemy.state, [1, 1], {
        side: { value: "ALLY" },
        vitality: vitality(10000, { defense: attribute(1000) }),
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const hit = (state) =>
        damage(state, {
            source: null,
            target: enemy.ref,
            attackHit: null,
            parameters: parameters(11000, "TRUE"),
        }).state;
    let state = advanceTo(hit(ally.state), 31);
    for (let n = 0; n < 9; n++) {
        state = hit(state);
    }
    assert.equal(enemy.ref.get(state).vitality.health.hp, 1);
    const revived = advanceTo(state, 320);
    assert.equal(enemy.ref.get(revived).vitality.health.hp, 10000);
    assert.equal(ally.ref.get(revived).vitality.health.hp, 9650);
});
