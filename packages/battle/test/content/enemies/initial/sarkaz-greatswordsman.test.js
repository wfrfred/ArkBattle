// Contract: [Sarkaz Greatswordsman](../../../../../../docs/content/enemies/initial/sarkaz-greatswordsman.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEnemyResolver } from "../../../../dist/content/enemies/catalog.js";
import { acquire, calculateOffset, relations, release } from "../../../../dist/core/battle/blocking/index.js";
import { step } from "../../../../dist/core/battle/index.js";
import { hasExecution } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { battle } from "../../../helpers/battle.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";
import { spawn } from "../../../helpers/unit.js";

test("the Sarkaz Greatswordsman skips its opening windup on follow-ups and re-engagement during cooldown", () => {
    const { definition } = createEnemyResolver(enemyDatabase)({
        id: "enemy_1010_demon", level: 0, overwrittenData: null,
    });
    const guard = target(battle(), [1.1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const plan = { startPosition: [1, 1], destination: { type: "MOVE", position: [6, 1] }, checkpoints: [] };
    const enemy = spawn(guard.state, definition, plan.startPosition, {
        locomotion: { mode: "WALK" },
        facing: { direction: "RIGHT" },
        route: { plan, offset: [0, 0] },
    });
    const started = advanceUntil(enemy.state, state => hasExecution(state, enemy.ref, null), 3);
    const beforeOpening = advanceTo(started, started.tick + 26);
    assert.equal(guard.ref.get(beforeOpening).vitality.health.hp, 10000);
    const opening = step(beforeOpening, []);
    assert.equal(guard.ref.get(opening).vitality.health.hp, 9400);

    const cooling = advanceTo(opening, started.tick + 45);
    const released = release(cooling, relations(cooling, enemy.ref));
    const reengaged = acquire(released, guard.ref, enemy.ref);
    for (const state of [cooling, reengaged]) {
        const beforeFollowUp = advanceTo(state, started.tick + 60 + 14);
        assert.equal(guard.ref.get(beforeFollowUp).vitality.health.hp, 9400);
        assert.equal(guard.ref.get(step(beforeFollowUp, [])).vitality.health.hp, 8800);
    }
});
