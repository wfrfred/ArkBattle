// Contract: [铁灯盘](../../../docs/content/enemies/iron-lampstand.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../dist/core/battle/resource/hp/damage/index.js";
import * as healing from "../../../dist/core/battle/resource/hp/healing/index.js";
import { blocker } from "../../../dist/core/unit/capability/blocking/index.js";
import { battle } from "../../helpers/battle.js";
import { spawnEnemy } from "../../helpers/enemy.js";
import { advanceTo, target } from "../../helpers/scenario.js";

test("a directly resolved iron lampstand takes physical hits and walks through a guard", () => {
    const lamp = spawnEnemy(battle(), "enemy_1210_msfden_2", "WALK");
    const guard = target(lamp.state, [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const hit = deal(
        guard.state,
        createRequest({
            source: guard.ref,
            target: lamp.ref,
            attackHit: null,
            applyWay: "MELEE",
            parameters: { type: "PHYSICAL", attack: { power: 400 } },
        }),
    ).state;
    const healed = healing.apply({
        state: hit,
        request: { source: null, target: lamp.ref, parameters: { power: 100, multiplier: 1 } },
        value: { initial: { type: "NORMAL", amount: 100 } },
    }, { forbidden: new Set(["UNSPECIFIED"]), exclude: [] });
    const passed = advanceTo(healed.state, 95);
    assert.equal(lamp.ref.get(passed).vitality.health.hp, 44);
    assert.ok(lamp.ref.get(passed).position[0] > 2);
    assert.equal(guard.ref.get(passed).vitality.health.hp, 10000);
});
