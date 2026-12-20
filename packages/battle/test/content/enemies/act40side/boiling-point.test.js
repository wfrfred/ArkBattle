// Contract: [Boiling Point](../../../../../../docs/content/enemies/act40side/boiling-point.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install } from "../../../../dist/core/effect/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("each Boiling Point starts its own pulse and applies Burn even through a blocked Arts hit", () => {
    const ally = target(battle(), [2, 1], { side: { value: "ALLY" }, elemental: elemental(allyBursts) });
    const first = spawnEnemy(install(ally.state, ally.ref, blockOnce(), effectInitial).state,
        "enemy_10054_cjhot", "WALK", { destination: null });
    const second = spawnEnemy(advanceTo(first.state, 15), "enemy_10054_cjhot", "WALK", { destination: null });
    const before = advanceTo(second.state, 29);
    assert.equal(ally.ref.get(before).elemental.ep.BURN, 1000);
    const blocked = advanceTo(before, 31);
    assert.equal(ally.ref.get(blocked).vitality.health.hp, 10000);
    assert.equal(ally.ref.get(blocked).elemental.ep.BURN, 944);
    const hit = advanceTo(blocked, 46);
    assert.equal(ally.ref.get(hit).vitality.health.hp, 9860);
    assert.equal(ally.ref.get(hit).elemental.ep.BURN, 888);
});
