// Contract: [Simulated Corrosion](../../../../../../docs/content/enemies/act1autochess/simulated-corrosion.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create as modifier } from "../../../../dist/core/common/modifier.js";
import { setAttackContribution } from "../../../../dist/core/unit/capability/offense/index.js";
import { remove, setPosition, update } from "../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

const ally = { side: { value: "ALLY" }, profession: { base: "GUARD", sub: "LORD", extra: [] } };

function corrosion() {
    return spawnEnemy(battle(), "enemy_9006_actoxi", "WALK");
}

test("Corrosion tracks the killer, then leaves stationary fog using death-time attack for each contact", () => {
    const enemy = corrosion();
    const killer = target(enemy.state, [2, 1], ally);
    const token = target(killer.state, [4, 1], {
        ...ally, layer: { type: "AIR" }, profession: { base: "TOKEN", sub: null, extra: [] },
        vitality: vitality(1000, { resistance: attribute(20) }),
    });
    const buffed = update(token.state, enemy.ref, setAttackContribution({
        id: "test/attack", group: null, value: [modifier({ addition: 100 })],
    }));
    const launched = remove(buffed, enemy.ref, { reason: "DEATH", killer: killer.ref });
    const moved = update(advanceTo(launched, 2), killer.ref, setPosition([4, 1]));
    const before = advanceTo(moved, 47);
    assert.equal(killer.ref.get(before).vitality.health.hp, 10000);
    const pulse = advanceTo(before, 48);
    assert.equal(killer.ref.get(pulse).vitality.health.hp, 9925);
    assert.equal(token.ref.get(pulse).vitality.health.hp, 940);

    const left = update(pulse, killer.ref, setPosition([6, 1]));
    const after = advanceTo(left, 300);
    assert.equal(killer.ref.get(after).vitality.health.hp, 9925);
    assert.equal(token.ref.get(after).vitality.health.hp, 520);
    assert.equal(after.battlefield.projectiles.size, 0);
});

test("Corrosion needs a killer and falls back to its own position for a trap kill", () => {
    const enemy = corrosion();
    assert.equal(remove(enemy.state, enemy.ref, { reason: "DEATH", killer: null }).battlefield.projectiles.size, 0);
    const trap = target(enemy.state, [4, 1], { ...ally, profession: { base: "TRAP", sub: null, extra: [] } });
    const nearby = target(trap.state, [1, 1], ally);
    const hit = advanceTo(remove(nearby.state, enemy.ref, { reason: "DEATH", killer: trap.ref }), 31);
    assert.equal(nearby.ref.get(hit).vitality.health.hp, 9940);
});
