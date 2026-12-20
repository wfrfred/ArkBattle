// Contract: [Nucleus Drifter](../../../../../../docs/content/enemies/act34side/nucleus-drifter.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Nucleus Drifter prioritizes a high tile and uses the attack blackboard's Neural ratio", () => {
    const map = battle().battlefield.map;
    const tiles = map.tiles.replace(map.columns + 3, {
        ...map.tiles.get(map.columns + 3).state, elevation: "HIGHLAND",
    });
    const ally = { side: { value: "ALLY" }, elemental: elemental(allyBursts) };
    const low = target(battle([], { map: { ...map, tiles } }), [2, 1], ally);
    const high = target(low.state, [3, 1], ally);
    const drifter = spawnEnemy(high.state, "enemy_1435_dsflys", "FLY");
    const hit = advanceTo(drifter.state, 35);
    assert.equal(low.ref.get(hit).vitality.health.hp, 10000);
    assert.equal(high.ref.get(hit).vitality.health.hp, 9700);
    assert.equal(high.ref.get(hit).elemental.ep.NEURAL, 955);
});
