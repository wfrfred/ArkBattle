// Contract: [Sharphelm Knight](../../../../../../docs/content/enemies/act13d5/sharphelm-knight.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyAdjustment } from "../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { effectInitial } from "../../../helpers/effect.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";
import { damage, parameters } from "../../../helpers/vitality.js";

const ally = { side: { value: "ALLY" } };

test("Sharphelm Knight strikes a ground target without a blocker", () => {
    const knight = spawnEnemy(battle(), "enemy_1104_lfkght", "WALK");
    const guard = target(knight.state, [2, 1], {
        ...ally,
        vitality: vitality(10000, { defense: attribute(1000) }),
    });
    const hit = advanceTo(guard.state, 30);
    assert.equal(guard.ref.get(hit).vitality.health.hp, 9450);
});

test("Sharphelm captains skip another source's weakened attacker even if it still ranks first", () => {
    const first = spawnEnemy(battle(), "enemy_1104_lfkght_3", "WALK", { destination: null });
    const second = spawnEnemy(advanceTo(first.state, 5), "enemy_1104_lfkght_3", "WALK", {
        destination: null,
    });
    const weak = target(second.state, [4, 1], ally);
    const strong = target(weak.state, [5, 1], {
        ...ally,
        layer: { type: "AIR" },
        offense: { attack: attribute(100) },
    });
    const cast = advanceTo(strong.state, 313);
    assert.equal(resolveAttack(cast, strong.ref.get(cast)), 50);
    assert.equal(resolveAttack(cast, weak.ref.get(cast)), 10);
    const next = advanceTo(cast, 318);
    assert.equal(resolveAttack(next, weak.ref.get(next)), 5);
});

test("Sharphelm Knight clears silence and restarts the full initial cooldown after rebirth", () => {
    const enemy = spawnEnemy(battle(), "enemy_1104_lfkght_3", "WALK", { destination: null });
    const operator = target(enemy.state, [5, 1], ally);
    const silenced = install(operator.state, enemy.ref, silence, effectInitial).state;
    const ready = advanceTo(silenced, 320);
    assert.equal(resolveAttack(ready, operator.ref.get(ready)), 10);
    const lethal = (state) =>
        damage(state, {
            source: null,
            target: enemy.ref,
            attackHit: null,
            parameters: parameters(30000, "TRUE"),
        });
    const down = lethal(ready);
    assert.equal(down.value.killed, false);
    const early = advanceTo(down.state, 441);
    assert.equal(enemy.ref.get(early).vitality.health.hp, 1);
    const boosted = applyAdjustment(advanceTo(early, 445), {
        source: null, target: enemy.ref, killer: null, delta: 6000,
    }).state;
    assert.ok(enemy.ref.get(boosted).vitality.health.hp > 6000);
    const rising = advanceTo(boosted, 456);
    near(enemy.ref.get(rising).vitality.health.hp, 2000);
    const back = advanceTo(rising, 471);
    assert.equal(enemy.ref.get(back).vitality.health.hp, 4000);
    const before = advanceTo(back, 782);
    assert.equal(resolveAttack(before, operator.ref.get(before)), 10);
    const cast = advanceTo(before, 783);
    assert.equal(resolveAttack(cast, operator.ref.get(cast)), 5);
    assert.equal(lethal(cast).value.killed, true);
});
