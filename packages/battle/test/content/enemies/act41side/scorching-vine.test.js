// Contract: [灼藤](../../../../../../docs/content/enemies/act41side/scorching-vine.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("a fully charged vine splashes only other targets and spends its boost after output", () => {
    const vine = spawnEnemy(battle(), "enemy_10067_ftsjc", "WALK", { destination: null });
    const charged = advanceTo(vine.state, 1510);
    assert.equal(resolveAttack(charged, vine.ref.get(charged)), 2400);
    const ally = { side: { value: "ALLY" }, elemental: elemental(allyBursts) };
    const guard = target(charged, [1, 1], {
        ...ally, blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const neighbour = target(guard.state, [2, 2], ally);
    const values = (state, ref) => {
        const unit = ref.get(state);
        return [unit.vitality.health.hp, unit.elemental.ep.BURN];
    };
    const first = advanceTo(neighbour.state, 1540);
    assert.deepEqual(values(first, guard.ref), [7600, 400]);
    assert.deepEqual(values(first, neighbour.ref), [7600, 400]);
    assert.equal(resolveAttack(first, vine.ref.get(first)), 800);
    const second = advanceTo(first, 1650);
    assert.deepEqual(values(second, guard.ref), [6800, 240]);
    assert.deepEqual(values(second, neighbour.ref), [7600, 400]);
});
