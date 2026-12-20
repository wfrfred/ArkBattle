// Contract: [Protagonist](../../../../../../docs/content/enemies/act43side/protagonist.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";
import { damage, parameters } from "../../../helpers/vitality.js";

test("Protagonist's ordinary shot inflicts Neural damage outside a shooting zone", () => {
    const enemy = spawnEnemy(battle(), "enemy_10098_crhro", "WALK", { destination: null });
    const far = target(enemy.state, [3, 1], { side: { value: "ALLY" } });
    const idle = advanceTo(far.state, 30);
    assert.equal(far.ref.get(idle).vitality.health.hp, 10000);
    const near = target(idle, [2, 1], {
        side: { value: "ALLY" },
        elemental: elemental(allyBursts),
    });
    const hit = advanceTo(near.state, 50);
    assert.equal(near.ref.get(hit).vitality.health.hp, 9280);
    assert.equal(near.ref.get(hit).elemental.ep.NEURAL, 892);
});

test("Protagonist interrupts a shot, stays still while recovering and returns once at full HP", () => {
    const enemy = spawnEnemy(battle(), "enemy_10098_crhro", "WALK");
    const ally = target(enemy.state, [2, 1], { side: { value: "ALLY" } });
    const lethal = (state) =>
        damage(state, {
            source: null,
            target: enemy.ref,
            attackHit: null,
            parameters: parameters(20000, "TRUE"),
        });
    const down = lethal(advanceTo(ally.state, 5)).state;
    assert.equal(lethal(down).value.type, "REJECTED");
    const waiting = advanceTo(down, 94);
    assert.deepEqual(enemy.ref.get(waiting).position, enemy.ref.get(down).position);
    assert.equal(ally.ref.get(waiting).vitality.health.hp, 10000);
    const back = advanceTo(waiting, 116);
    assert.equal(enemy.ref.get(back).vitality.health.hp, 15000);
    assert.equal(ally.ref.get(back).vitality.health.hp, 9280);
    assert.equal(lethal(back).value.killed, true);
});

test("Protagonist replaces a departed target before the projectile launches", () => {
    const enemy = spawnEnemy(battle(), "enemy_10098_crhro", "WALK", { destination: null });
    const initial = target(enemy.state, [2, 1], { side: { value: "ALLY" } });
    const windup = advanceTo(initial.state, 5);
    const replacement = target(remove(windup, initial.ref, { reason: "RETREAT" }), [1, 2], {
        side: { value: "ALLY" },
    });
    const hit = advanceTo(replacement.state, 20);
    assert.equal(replacement.ref.get(hit).vitality.health.hp, 9280);
});
