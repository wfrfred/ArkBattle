import { createEnemyResolver } from "../../dist/content/enemies/catalog.js";
import { enemyDatabase } from "./enemy-database.js";
import { spawn } from "./unit.js";

const resolve = createEnemyResolver(enemyDatabase);

export function spawnEnemy(state, id, mode, { level = 0, overwrittenData = null, destination = [6, 1] } = {}) {
    const { definition } = resolve({ id, level, overwrittenData });
    const plan = {
        startPosition: [1, 1],
        destination: destination === null ? null : { type: "MOVE", position: destination },
        checkpoints: [],
    };
    return spawn(state, definition, plan.startPosition, {
        locomotion: { mode },
        facing: { direction: "RIGHT" },
        route: { plan, offset: [0, 0] },
    });
}
