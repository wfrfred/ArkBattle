// Contract: [Sarkaz Bloodline Bombardier](../../../../../../docs/content/enemies/main-13/sarkaz-bloodline-bombardier.md).
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { all } from "../../../../dist/core/projectile/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { remove, setPosition, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";
import assert from "node:assert/strict";
import { test } from "node:test";

test("a shell survives its caster and samples the landing area after the four second fuse", () => {
    const caster = spawnEnemy(battle(), "enemy_1361_dthrow", "WALK", { destination: null });
    const victim = target(caster.state, [2.5, 1], { side: { value: "ALLY" } });
    const dead = remove(advanceTo(victim.state, 32), caster.ref, { reason: "DEATH", killer: null });
    let state = advanceTo(dead, 153);
    assert.equal(victim.ref.get(state).vitality.health.hp, 10000);
    state = update(state, victim.ref, setPosition([6, 1]));
    const replacement = target(state, [2.5, 1], { side: { value: "ALLY" } });
    const blast = advanceTo(replacement.state, 165);
    assert.equal(victim.ref.get(blast).vitality.health.hp, 10000);
    assert.equal(replacement.ref.get(blast).vitality.health.hp, 9550);
});

test("engaging a blocker while the ranged attack cools down can launch a second shell", () => {
    const caster = spawnEnemy(battle(), "enemy_1361_dthrow_2", "WALK", { destination: null });
    const victim = target(caster.state, [2.7, 1], { side: { value: "ALLY" } });
    const guard = target(advanceTo(victim.state, 61), [1, 1], {
        side: { value: "ALLY" },
        blocker: { capacity: 1, calculateOffset, rule: blocker.ground, restrictions: [] },
    });
    const engaged = acquire(guard.state, guard.ref, caster.ref);
    assert.equal(all(advanceTo(engaged, 100)).toArray().length, 2);
});
