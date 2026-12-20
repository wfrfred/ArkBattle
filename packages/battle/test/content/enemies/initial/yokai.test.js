// Contract: [Yokai](../../../../../../docs/content/enemies/initial/yokai.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEnemyResolver } from "../../../../dist/content/enemies/catalog.js";
import { receiving } from "../../../../dist/core/battle/resource/hp/decrease.js";
import { Hooks } from "../../../../dist/core/hook.js";
import { resolveApplyWay } from "../../../../dist/core/unit/capability/action/index.js";
import { battle } from "../../../helpers/battle.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { advanceTo, target } from "../../../helpers/scenario.js";
import { spawn } from "../../../helpers/unit.js";

test("the ranged Yokai MKII deals melee damage to an airborne target", () => {
    const { definition } = createEnemyResolver(enemyDatabase)({
        id: "enemy_1005_yokai_2", level: 0, overwrittenData: null,
    });
    const hits = [];
    const ally = target(battle(), [2.5, 1], {
        side: { value: "ALLY" },
        layer: { type: "AIR" },
        hooks: Hooks.empty().set(receiving, {
            id: "test/attack-way", priority: 0,
            invoke(state, { request }, value) {
                hits.push(request.applyWay);
                return { state, value };
            },
        }),
    });
    const plan = { startPosition: [1, 1], destination: { type: "MOVE", position: [6, 1] }, checkpoints: [] };
    const drone = spawn(ally.state, definition, plan.startPosition, {
        locomotion: { mode: "FLY" },
        facing: { direction: "RIGHT" },
        route: { plan, offset: [0, 0] },
    });

    assert.equal(resolveApplyWay(drone.ref.get(drone.state)), "RANGED");
    advanceTo(drone.state, 9);
    assert.deepEqual(hits, ["MELEE"]);
});
