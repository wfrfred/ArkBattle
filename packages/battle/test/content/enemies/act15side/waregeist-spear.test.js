// Contract: [沉沙、新硎](../../../../../../docs/content/enemies/act15side/waregeist-spear.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { cancelForUnit } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { all, remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

function engage(id) {
    const enemy = spawnEnemy(battle(), id, "WALK", { destination: null });
    const guard = target(enemy.state, [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    return { state: guard.state, enemy: enemy.ref, guard: guard.ref };
}

function heads(state, parent) {
    const born = advanceTo(
        remove(state, parent, { reason: "DEATH", killer: null }),
        state.tick + 22,
    );
    return all(born)
        .filter((unit) => unit.side.value === "ENEMY")
        .map((unit) => unit.definition.id)
        .toArray();
}

test("a cancelled windup keeps the spearhead but a prevented output spends it", () => {
    const { state, enemy, guard } = engage("enemy_1207_sfji_2");
    const windup = advanceTo(state, 8);
    const cancelled = cancelForUnit(windup, enemy, "INTERRUPTED");
    assert.deepEqual(heads(cancelled, enemy), Array(4).fill("enemy_1208_msfji_2"));
    const protectedGuard = install(windup, guard, blockOnce(), effectInitial).state;
    const struck = advanceTo(protectedGuard, 19);
    assert.equal(guard.get(struck).vitality.health.hp, 10000);
    assert.deepEqual(heads(struck, enemy), Array(3).fill("enemy_1208_msfji_2"));
});

test("the fourth output keeps enhanced attack through recovery and leaves at least one spearhead", () => {
    const { state, enemy, guard } = engage("enemy_1207_sfji");
    const fourth = advanceTo(state, 216);
    assert.equal(guard.get(fourth).vitality.health.hp, 10000 - 4 * 1870);
    assert.equal(resolveAttack(fourth, enemy.get(fourth)), 1870);
    const recovered = advanceTo(fourth, 240);
    assert.equal(resolveAttack(recovered, enemy.get(recovered)), 1100);
    const fifth = advanceTo(recovered, 282);
    assert.equal(guard.get(fifth).vitality.health.hp, 10000 - 4 * 1870 - 1100);
    assert.deepEqual(heads(fifth, enemy), ["enemy_1208_msfji"]);
});
