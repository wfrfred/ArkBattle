// Contract: [Possessed Heavy Defender](../../../docs/content/enemies/possessed-heavy-defender.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { enemyId, resolve } from "../../../dist/content/enemies/possessed-heavy-defender/parameters.js";
import { create } from "../../../dist/content/enemies/possessed-heavy-defender/unit.js";
import { selectEnemyData } from "../../../dist/data/enemy-database.js";
import { battle } from "../../helpers/battle.js";
import { enemyDatabase } from "../../helpers/enemy-database.js";
import { advanceTo } from "../../helpers/scenario.js";
import { spawn } from "../../helpers/unit.js";
import { damage, parameters } from "../../helpers/vitality.js";

test("Possessed Heavy Defender regenerates 200 HP per second up to full health", () => {
    const definition = create(resolve(selectEnemyData(enemyDatabase.get(enemyId), 0)));
    const plan = { startPosition: [0, 1], destination: { type: "MOVE", position: [6, 1] }, checkpoints: [] };
    const defender = spawn(battle(), definition, plan.startPosition, {
        locomotion: { mode: "WALK" },
        facing: { direction: "RIGHT" },
        route: { plan, offset: [0, 0] },
    });
    const wounded = damage(defender.state, {
        source: null, target: defender.ref, attackHit: null, parameters: parameters(250, "TRUE"),
    }).state;
    const recovered = advanceTo(wounded, wounded.tick + 30);
    assert.ok(Math.abs(defender.ref.get(recovered).vitality.health.hp - 9950) < 1e-6);
    const full = advanceTo(recovered, recovered.tick + 8);
    assert.equal(defender.ref.get(full).vitality.health.hp, 10000);
});
