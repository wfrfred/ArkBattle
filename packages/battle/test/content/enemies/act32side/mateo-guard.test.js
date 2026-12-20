// Contract: [Mateo Guard](../../../../../../docs/content/enemies/act32side/mateo-guard.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("the V3_1_1 guard fires only the first two animation events and waits fifteen seconds from cast end", () => {
    const overwrittenData = {
        skills: [
            {
                prefabKey: "CrossBomb",
                priority: 0,
                cooldown: 15,
                initCooldown: 2,
                spCost: 0,
                blackboard: [
                    { key: "projectile_range", value: 1.1 },
                    { key: "times", value: 2 },
                    { key: "atk_scale", value: 0.4 },
                ],
            },
        ],
    };
    const enemy = spawnEnemy(battle(), "enemy_1409_bdguad_2", "WALK", {
        destination: null,
        overwrittenData,
    });
    const ally = { side: { value: "ALLY" } };
    const front = target(enemy.state, [4, 1], ally);
    const side = target(front.state, [4, 2], ally);
    const hit = advanceTo(side.state, 160);
    assert.equal(front.ref.get(hit).vitality.health.hp, 8960);
    assert.equal(side.ref.get(hit).vitality.health.hp, 8960);
    assert.equal(enemy.ref.get(hit).action.actions.get("cross-bomb").cooldown.readyAtTick, 601);
});
test("blocking Mateo's Guard removes its damage reduction", () => {
    const enemy = spawnEnemy(battle(), "enemy_1409_bdguad_2", "WALK", { destination: null });
    const hit = (state) =>
        deal(
            state,
            createRequest({
                source: null,
                target: enemy.ref,
                attackHit: null,
                applyWay: "NONE",
                parameters: { type: "ARTS", attack: { power: 1000 } },
            }),
        ).state;
    const loss = (state) =>
        enemy.ref.get(state).vitality.health.hp - enemy.ref.get(hit(state)).vitality.health.hp;
    const guard = target(enemy.state, [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const blocked = advanceTo(guard.state, 1);
    assert.ok(loss(blocked) > 0);
    assert.equal(loss(enemy.state), loss(blocked) * 0.6);
});
