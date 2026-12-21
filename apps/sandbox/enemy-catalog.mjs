import assert from "node:assert/strict";
import { selectEnemyData } from "arkbattle/data/enemy-database.js";

export function enemyCatalog(database, enemyLevels, attr, required) {
    const enemies = [];
    const available = new Set();
    for (const [id, record] of database) {
        const levels = enemyLevels.get(id);
        // These units require a dying lantern or a projectile to supply their starting state.
        if (!levels || id === "enemy_1210_msfden_2" || id === "enemy_9016_acstmr") continue;
        const { fields } = selectEnemyData(record, 0);
        const fly = attr[id]?.isFlyEnemy ?? fields.motion === "FLY";
        assert(typeof fields.name === "string" && fields.name.length, `${id}: missing name`);
        if (fields.motion != null) assert.equal(fields.motion, fly ? "FLY" : "WALK", id);
        enemies.push({ id, label: fields.name, fly, levels });
        if (levels.includes(0)) available.add(id);
    }
    for (const id of required) assert(available.has(id), `${id}: missing preset level 0`);
    return enemies;
}
