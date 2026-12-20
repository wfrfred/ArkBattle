// Contract: [Dor-β](../../../../../../docs/content/enemies/act19side/dor-replica.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEnemyResolver } from "../../../../dist/content/enemies/catalog.js";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { advanceTo, target } from "../../../helpers/scenario.js";
import { spawn } from "../../../helpers/unit.js";

test("Dor-β keeps its ranged cooldown when switching from a high-taunt target to its blocker", () => {
    const { definition } = createEnemyResolver(enemyDatabase)({
        id: "enemy_1252_lysytb_2", level: 0, overwrittenData: null,
    });
    const ally = {
        side: { value: "ALLY" },
        vitality: vitality(1000, { defense: attribute(100) }),
    };
    const distant = target(battle(), [2.7, 1], {
        ...ally,
        targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(1), restrictions: [] },
    });
    const plan = { startPosition: [1, 1], destination: { type: "MOVE", position: [6, 1] }, checkpoints: [] };
    const replica = spawn(distant.state, definition, plan.startPosition, {
        locomotion: { mode: "WALK" },
        facing: { direction: "RIGHT" },
        route: { plan, offset: [0, 0] },
    });
    const first = advanceTo(replica.state, 14);
    assert.equal(first.battlefield.projectiles.size, 1);
    const guard = target(advanceTo(first, 25), [1.2, 1], {
        ...ally,
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    assert.equal(distant.ref.get(guard.state).vitality.health.hp, 680);

    const waiting = advanceTo(guard.state, 109);
    assert.equal(guard.ref.get(waiting).vitality.health.hp, 1000);
    assert.equal(waiting.battlefield.projectiles.size, 0);
    const second = advanceTo(waiting, 110);
    assert.equal(second.battlefield.projectiles.size, 1);
    const hit = advanceTo(second, 115);
    assert.equal(guard.ref.get(hit).vitality.health.hp, 680);
    assert.equal(distant.ref.get(hit).vitality.health.hp, 680);
});
