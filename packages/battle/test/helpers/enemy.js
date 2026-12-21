import { createEnemyResolver } from "../../dist/content/enemies/catalog.js";
import { enemyDatabase } from "./enemy-database.js";
import { spawn } from "./unit.js";

const resolve = createEnemyResolver(enemyDatabase);

export function spawnEnemy(state, id, mode, {
    level = 0, overwrittenData = null, startPosition = [1, 1], destination = [6, 1], checkpoints = [], hooks,
} = {}) {
    const { definition } = resolve({ id, level, overwrittenData });
    const plan = {
        startPosition,
        destination: destination === null ? null : { type: "MOVE", position: destination },
        checkpoints,
    };
    return spawn(state, definition, plan.startPosition, {
        locomotion: { mode },
        facing: { direction: "RIGHT" },
        route: { plan, offset: [0, 0] },
    }, hooks);
}
