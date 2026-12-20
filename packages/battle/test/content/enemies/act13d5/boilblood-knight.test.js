// Contract: [沸血骑士团精锐](../../../../../../docs/content/enemies/act13d5/boilblood-knight.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { forHost } from "../../../../dist/core/effect/index.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Boilblood Knights count allied deaths independently and enter Rage at the next release", () => {
    const victim = target(battle(), [4, 1], { layer: { type: "AIR" } });
    const first = spawnEnemy(victim.state, "enemy_1103_wdkght_2", "WALK", { destination: null });
    const second = spawnEnemy(first.state, "enemy_1103_wdkght_2", "WALK", { destination: null });
    const exit = target(second.state, [3, 1]);
    const death = { reason: "DEATH", killer: null };
    const one = remove(remove(exit.state, exit.ref, { reason: "EXIT" }), victim.ref, death);
    for (const knight of [first, second]) {
        assert.equal(resolveSpeed(knight.ref.get(one)), 105);
    }

    let state = remove(one, second.ref, death);
    for (let i = 0; i < 9; ++i) {
        const unit = target(state, [3, 1]);
        state = remove(unit.state, unit.ref, death);
    }
    assert.equal(resolveAttack(state, first.ref.get(state)), 1300);
    assert.equal(resolveSpeed(first.ref.get(state)), 150);
    const guard = target(state, [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const raging = state => forHost(state, first.ref).some(e => e.definition.id === "boilblood-knight/rage");
    const windup = advanceTo(guard.state, 10);
    assert.equal(raging(windup), false);
    assert.equal(raging(advanceTo(windup, 30)), true);
});
