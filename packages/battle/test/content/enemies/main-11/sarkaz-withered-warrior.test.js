// Contract: [Sarkaz Withered Warrior](../../../../../../docs/content/enemies/main-11/sarkaz-withered-warrior.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { remove, setPosition, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("overlapping death pollution follows the victim's elevation and ends on exit", () => {
    const map = battle().battlefield.map;
    const tiles = map.tiles.replace(map.columns + 2, {
        ...map.tiles.get(map.columns + 2).state,
        elevation: "HIGHLAND",
    });
    const victim = target(battle([], { map: { ...map, tiles } }), [1, 1], {
        side: { value: "ALLY" },
    });
    const first = spawnEnemy(victim.state, "enemy_1267_nhpbr", "WALK");
    const death = { reason: "DEATH", killer: null };
    const muted = install(first.state, first.ref, silence, effectInitial).state;
    const hp = (s) => victim.ref.get(s).vitality.health.hp;
    assert.equal(hp(advanceTo(remove(muted, first.ref, death), 35)), 10000);
    const second = spawnEnemy(first.state, "enemy_1267_nhpbr", "WALK");
    const active = remove(remove(second.state, first.ref, death), second.ref, death);
    const low = advanceTo(active, 30);
    assert.equal(hp(low), 9950);
    const high = advanceTo(update(low, victim.ref, setPosition([2, 1])), 60);
    assert.equal(hp(high), 9925);
    assert.equal(hp(advanceTo(update(high, victim.ref, setPosition([5, 1])), 100)), 9925);
});
