// Contract: [Flying Toaster](../../../../../../docs/content/enemies/act47side/flying-toaster.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { groundBound } from "../../../../dist/core/effects/abnormal/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("the toaster's airborne drop survives grounding but blocking replaces subsequent drops with melee", () => {
    const toaster = spawnEnemy(battle(), "enemy_10147_nsbomb", "FLY", { destination: null });
    const ally = { side: { value: "ALLY" } };
    const bystander = target(toaster.state, [1.7, 1], ally);
    const air = target(bystander.state, [1.5, 1], { ...ally, layer: { type: "AIR" } });
    const guard = target(air.state, [1, 1], {
        ...ally, blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const falling = advanceTo(guard.state, 78);
    assert.equal(guard.ref.get(falling).vitality.health.hp, 10000);
    const landed = install(falling, toaster.ref, groundBound, effectInitial).state;
    const done = advanceTo(landed, 170);
    assert.equal(bystander.ref.get(done).vitality.health.hp, 9340);
    assert.equal(air.ref.get(done).vitality.health.hp, 10000);
    assert.equal(guard.ref.get(done).vitality.health.hp, 9010);
});
