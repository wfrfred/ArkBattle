// Contract: [Chill Originium Slug](../../../../../../docs/content/enemies/main-06/chill-originium-slug.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install } from "../../../../dist/core/effect/index.js";
import { applyColdForAlly, isCold, isFrozen } from "../../../../dist/core/effects/abnormal/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Chill Originium Slug applies ten seconds of ally cold even when blast damage is cancelled", () => {
    const slug = spawnEnemy(battle(), "enemy_1067_snslime", "WALK");
    const ally = { side: { value: "ALLY" } };
    const shielded = target(slug.state, [2.6, 1], ally);
    const chilled = target(shielded.state, [1, 2], ally);
    const cold = applyColdForAlly(chilled.state, chilled.ref, null, 60);
    const ready = install(cold, shielded.ref, blockOnce(), effectInitial).state;
    const hit = advanceTo(remove(ready, slug.ref, { reason: "DEATH", killer: null }), 31);
    assert.equal(shielded.ref.get(hit).vitality.health.hp, 10000);
    assert.equal(chilled.ref.get(hit).vitality.health.hp, 9400);
    assert.equal(isFrozen(hit, chilled.ref), true);
    assert.equal(isCold(advanceTo(hit, 330), shielded.ref), true);
    assert.equal(isCold(advanceTo(hit, 331), shielded.ref), false);
});
