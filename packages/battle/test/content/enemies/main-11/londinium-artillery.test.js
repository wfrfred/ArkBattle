// Contract: [Londinium Artillery](../../../../../../docs/content/enemies/main-11/londinium-artillery.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { hasImmunity, stunImmunity } from "../../../../dist/core/effects/abnormal/index.js";
import { remove, setPosition, update } from "../../../../dist/core/unit/index.js";
import { vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Cannon anchors at release, marks by HP ratio and delivers ten delayed hits", () => {
    const enemy = spawnEnemy(battle(), "enemy_1273_stmgun_2", "WALK", { destination: null });
    const ally = { side: { value: "ALLY" } };
    const anchor = target(enemy.state, [2, 1], { ...ally, vitality: vitality(11000) });
    const near = target(anchor.state, [3, 1], ally);
    const casting = advanceTo(near.state, 301);
    assert.equal(hasImmunity(casting, enemy.ref, stunImmunity), true);
    const shifted = update(casting, anchor.ref, setPosition([5, 1]));
    const edge = target(shifted, [6, 2], { ...ally, vitality: vitality(8000) });
    const fired = advanceTo(edge.state, 422);
    assert.equal(anchor.ref.get(fired).vitality.health.hp, 9500);
    const marked = update(advanceTo(fired, 437), anchor.ref, setPosition([1, 2]));
    const next = target(marked, [5, 1], ally);
    const left = update(next.state, edge.ref, setPosition([2, 2]));
    assert.equal(edge.ref.get(advanceTo(left, 442)).vitality.health.hp, 8000);
    const first = advanceTo(left, 443);
    assert.equal(edge.ref.get(first).vitality.health.hp, 7587.5);
    const stopped = advanceTo(remove(first, enemy.ref, { reason: "RETREAT" }), 601);
    assert.equal(next.ref.get(stopped).vitality.health.hp, 10000);
    const done = advanceTo(first, 601);
    assert.equal(next.ref.get(done).vitality.health.hp, 10000 - 9 * 412.5);
    assert.equal(hasImmunity(done, enemy.ref, stunImmunity), false);
});
