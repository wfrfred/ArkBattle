// Contract: [卷心籽](../../../../../../docs/content/enemies/act41side/cabbage-seed.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install } from "../../../../dist/core/effect/index.js";
import { isDisarmed, isForceDisarmed, silence, stun } from "../../../../dist/core/effects/abnormal/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("the vine ignites a seed after its transition or immediately if casting is blocked", () => {
    const seed = spawnEnemy(battle(), "enemy_10065_ftzlc", "WALK", { destination: null });
    const die = state => remove(state, seed.ref, { reason: "DEATH", killer: null });
    assert.equal(die(advanceTo(seed.state, 30)).battlefield.projectiles.size, 0);
    const vine = spawnEnemy(seed.state, "enemy_10067_ftsjc", "WALK", { destination: null });
    const blocked = install(vine.state, seed.ref, stun, effectInitial).state;
    assert.equal(die(advanceTo(blocked, 7)).battlefield.projectiles.size, 1);

    const casting = advanceTo(vine.state, 7);
    assert.equal(isDisarmed(casting, seed.ref), true);
    assert.equal(isForceDisarmed(casting, seed.ref), true);
    assert.equal(die(casting).battlefield.projectiles.size, 0);
    const burning = advanceTo(remove(casting, vine.ref, { reason: "EXIT" }), 27);
    assert.equal(isForceDisarmed(burning, seed.ref), false);
    const ally = target(burning, [2, 1], { side: { value: "ALLY" } });
    const blast = die(install(ally.state, seed.ref, silence, effectInitial).state);
    assert.equal(ally.ref.get(advanceTo(blast, 39)).vitality.health.hp, 10000);
    assert.equal(ally.ref.get(advanceTo(blast, 40)).vitality.health.hp, 9520);
});
