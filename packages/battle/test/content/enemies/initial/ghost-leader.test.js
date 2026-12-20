// Contract: [Ghost Leader](../../../../../../docs/content/enemies/initial/ghost-leader.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEnemyResolver } from "../../../../dist/content/enemies/catalog.js";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { resolveApplyWay } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { battle } from "../../../helpers/battle.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { advanceUntil, target } from "../../../helpers/scenario.js";
import { spawn } from "../../../helpers/unit.js";

test("Ghost Leader walks through an available blocker without engaging", () => {
    const guard = target(battle(), [2, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const raw = structuredClone(enemyDatabase.get("enemy_1026_aghost"));
    const { attributes } = raw.Value[0].enemyData;
    delete attributes.baseAttackTime;
    delete attributes.attackSpeed;
    const resolveEnemy = createEnemyResolver(new Map([[raw.Key, raw]]));
    const { definition } = resolveEnemy({ id: raw.Key, level: 0, overwrittenData: null });
    const plan = { startPosition: [0, 1], destination: { type: "MOVE", position: [6, 1] }, checkpoints: [] };
    const ghost = spawn(guard.state, definition, plan.startPosition, {
        locomotion: { mode: "WALK" },
        facing: { direction: "RIGHT" },
        route: { plan, offset: [0, 0] },
    });
    const overlap = advanceUntil(ghost.state, state => ghost.ref.get(state).position[0] >= 2, 70);
    assert.equal(ghost.ref.get(overlap).blockable.relation, null);
    assert.equal(resolveApplyWay(ghost.ref.get(overlap)), "NONE");
    const passed = advanceUntil(overlap, state => ghost.ref.get(state).position[0] > 3, 40);
    assert.equal(guard.ref.get(passed).vitality.health.hp, 10000);
});
