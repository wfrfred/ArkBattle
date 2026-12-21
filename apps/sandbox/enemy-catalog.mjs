import assert from "node:assert/strict";
import { createEnemyResolver } from "arkbattle/content/enemies/catalog.js";
import { selectEnemyData } from "arkbattle/data/enemy-database.js";

// Their initial state comes from a dying lantern, an incoming projectile or a parent boss.
const dependentEnemies = new Set(["enemy_1210_msfden_2", "enemy_9016_acstmr", "enemy_9027_acfnca"]);

export function enemyCatalog(database, enemyLevels, attr, required) {
    const resolve = createEnemyResolver(database);
    const allies = [];
    const enemies = [];
    const available = new Set();
    for (const [id, record] of database) {
        const levels = enemyLevels.get(id);
        if (!levels || dependentEnemies.has(id)) continue;
        const { fields } = selectEnemyData(record, 0);
        const fly = attr[id]?.isFlyEnemy ?? fields.motion === "FLY";
        assert(typeof fields.name === "string" && fields.name.length, `${id}: missing name`);
        if (fields.motion != null) assert.equal(fields.motion, fly ? "FLY" : "WALK", id);
        const { definition } = resolve({ id, level: 0, overwrittenData: null });
        if (definition.side.value === "ALLY") {
            allies.push({ id, label: fields.name, fly });
            continue;
        }
        enemies.push({ id, label: fields.name, fly, levels });
        if (levels.includes(0)) available.add(id);
    }
    for (const id of required) assert(available.has(id), `${id}: missing preset level 0`);
    return { enemies, allies };
}
