// Contract: [Aberrant Beast](../../../../../../docs/content/enemies/main-16/aberrant-beast.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { resolveTaunt } from "../../../../dist/core/unit/capability/targetable/capability.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { target } from "../../../helpers/scenario.js";

test("ordinary damage beyond the miner shield capacity leaves the alpha beast in its armored mode", () => {
    const ally = target(battle(), [2, 1], { side: { value: "ALLY" } });
    const beast = spawnEnemy(ally.state, "enemy_10127_rkmbst_2", "WALK");
    const hit = (state, type) => deal(state, createRequest({
        source: ally.ref, target: beast.ref, applyWay: "MELEE", attackHit: null,
        parameters: { type, attack: { power: 5000 } },
    })).state;
    const state = hit(hit(hit(beast.state, "PHYSICAL"), "ARTS"), "TRUE");
    const self = beast.ref.get(state);
    assert.equal(self.vitality.health.hp, 27500 - 2450 - 2000 - 5000);
    assert.equal(resolveSpeed(self), 200);
    assert.equal(resolveTaunt(state, self), 1);
});
