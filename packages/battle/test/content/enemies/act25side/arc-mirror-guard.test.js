// Contract: [Arc Mirror Guard](../../../../../../docs/content/enemies/act25side/arc-mirror-guard.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { resolveDefense, resolveResistance } from "../../../../dist/core/unit/capability/vitality/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";

test("Arc Mirror Guard Leader loses armor after damage calculation up to the 85th hit", () => {
    const enemy = spawnEnemy(battle(), "enemy_1329_cbshld_2", "WALK", { overwrittenData: {
            // Keep the last five deductions observable above the defense floor.
            attributes: { def: { m_defined: true, m_value: 5000 } },
        }, destination: null });
    const hit = (state, type, power) => deal(state, createRequest({
        target: enemy.ref, source: null, attackHit: null, applyWay: "NONE",
        parameters: { type, attack: { power } },
    })).state;
    let state = hit(enemy.state, "PHYSICAL", 6000);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 13000 - 1000);
    assert.equal(resolveDefense(state, enemy.ref.get(state)), 4950);
    assert.equal(resolveResistance(state, enemy.ref.get(state)), 58);

    for (let hits = 1; hits < 84; hits++) state = hit(state, "TRUE", 1);
    assert.equal(resolveDefense(state, enemy.ref.get(state)), 800);
    state = hit(state, "TRUE", 1);
    assert.equal(resolveDefense(state, enemy.ref.get(state)), 750);
    state = hit(state, "TRUE", 1);
    assert.equal(resolveDefense(state, enemy.ref.get(state)), 750);
});
