// Contract: [Newborn Bloodline](../../../../../../docs/content/enemies/main-13/newborn-bloodline.md).
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { isSelfBound } from "../../../../dist/core/effects/abnormal/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { vitality, attribute } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target, near } from "../../../helpers/scenario.js";
import assert from "node:assert/strict";
import { test } from "node:test";

test("newborn scales arts damage with occupied slots and heals from the hit before overkill clipping", () => {
    const enemy = spawnEnemy(battle(), "enemy_1360_dfello", "WALK");
    const wounded = deal(
        enemy.state,
        createRequest({
            source: null,
            target: enemy.ref,
            applyWay: "NONE",
            attackHit: null,
            parameters: { type: "TRUE", attack: { power: 1000 } },
        }),
    ).state;
    const guard = target(wounded, [1, 1], {
        side: { value: "ALLY" },
        vitality: vitality(10, { defense: attribute(1000), resistance: attribute(50) }),
        blocker: { capacity: 3, calculateOffset, rule: blocker.ground, restrictions: [] },
    });
    const state = advanceTo(acquire(guard.state, guard.ref, enemy.ref), 16);
    assert.equal(guard.ref.get(state), undefined);
    near(enemy.ref.get(state).vitality.health.hp, 3000 + 60 * 2.2);
});

test("blood amber stays bound and loses one tenth of max HP each second until death", () => {
    const enemy = spawnEnemy(battle(), "enemy_1360_dfello", "WALK");
    const state = remove(enemy.state, enemy.ref, { reason: "DEATH", killer: null });
    const [seed] = state.schedule.waiting.wave;
    assert.equal(seed.get(state).definition.id, "enemy_1367_dseed");
    assert.ok(isSelfBound(state, seed));
    const guard = target(state, seed.get(state).position, {
        side: { value: "ALLY" },
        blocker: { capacity: 1, calculateOffset, rule: blocker.ground, restrictions: [] },
    });
    const faded = advanceTo(guard.state, 31);
    assert.equal(guard.ref.get(faded).blocker.relations.length, 0);
    assert.deepEqual(seed.get(faded).position, seed.get(state).position);
    assert.equal(seed.get(faded).vitality.health.hp, 2700);
    assert.equal(seed.get(advanceTo(faded, 301)), undefined);
});
