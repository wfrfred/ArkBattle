// Contract: [Delegation Shieldbearer](../../../../../../docs/content/enemies/act30side/delegation-shieldbearer.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveDefense, resolveResistance } from "../../../../dist/core/unit/capability/vitality/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo } from "../../../helpers/scenario.js";

test("Delegation Shieldbearer gains defense and resistance every three seconds up to ten layers", () => {
    const enemy = spawnEnemy(battle(), "enemy_1387_winshd", "WALK", { destination: null });
    let state = enemy.state;
    function armor(tick) {
        state = advanceTo(state, tick);
        const self = enemy.ref.get(state);
        return [resolveDefense(state, self), resolveResistance(state, self)];
    }
    assert.deepEqual(armor(89), [1200, 20]);
    assert.deepEqual(armor(90), [1320, 25]);
    assert.deepEqual(armor(900), [2400, 70]);
    assert.deepEqual(armor(990), [2400, 70]);
});
