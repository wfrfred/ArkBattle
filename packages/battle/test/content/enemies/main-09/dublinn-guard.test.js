// Contract: [Dublinn Guard](../../../../../../docs/content/enemies/main-09/dublinn-guard.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionAttributes } from "../../../../dist/content/common/capabilities.js";
import { step } from "../../../../dist/core/battle/index.js";
import { resolveBaseInterval, resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { remove, setPosition, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { target } from "../../../helpers/scenario.js";

test("an elite Shadowblade pairs across ranks and keeps its interval until the last guard leaves", () => {
    const ally = target(battle(), [2, 1], {
        side: { value: "ALLY" },
        action: { ...actionAttributes(140, 1), engagementAttack: null, definitions: [] },
    });
    const guard = spawnEnemy(ally.state, "enemy_1174_duholy", "WALK");
    const speed = state => resolveSpeed(ally.ref.get(state));
    assert.equal(speed(guard.state), 140);
    const blade = spawnEnemy(guard.state, "enemy_1175_dushdo_2", "WALK");
    const interval = state => resolveBaseInterval(blade.ref.get(state));
    const paired = step(blade.state, []);
    assert.equal(speed(paired), 110);
    assert.equal(interval(paired), 24);
    const elite = spawnEnemy(paired, "enemy_1174_duholy_2", "WALK");
    const together = step(elite.state, []);
    assert.equal(speed(together), 110);
    assert.equal(interval(together), 24);
    const single = remove(together, guard.ref, { reason: "EXIT" });
    assert.equal(interval(single), 24);
    assert.equal(speed(single), 110);
    const alone = step(update(single, blade.ref, setPosition([4, 1])), []);
    assert.equal(speed(alone), 140);
    assert.equal(interval(alone), 63);
});
