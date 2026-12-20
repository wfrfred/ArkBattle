// Contract: [Heavy Scout](../../../../../../docs/content/enemies/act32side/heavy-scout.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Heavy Scout exposes the attacker for five seconds even on a lethal hit unless silenced", () => {
    const enemy = spawnEnemy(battle(), "enemy_1402_tgshd_2", "WALK", { destination: null });
    const attacker = target(enemy.state, [4, 1], { side: { value: "ALLY" } });
    const kill = (state, source) => deal(state, createRequest({
        target: enemy.ref, source, killer: attacker.ref, attackHit: "HIT", applyWay: "RANGED",
        parameters: { type: "TRUE", attack: { power: 13000 } },
    })).state;
    const taken = state => deal(state, createRequest({
        target: attacker.ref, source: null, attackHit: null, applyWay: "NONE",
        parameters: { type: "TRUE", attack: { power: 100 } },
    })).value.received.amount;
    const muted = install(attacker.state, enemy.ref, silence, effectInitial).state;
    assert.equal(taken(kill(muted, attacker.ref)), 100);
    assert.equal(taken(kill(attacker.state, null)), 100);

    const exposed = kill(attacker.state, attacker.ref);
    assert.equal(taken(advanceTo(exposed, 149)), 120);
    assert.equal(taken(advanceTo(exposed, 150)), 100);
});
