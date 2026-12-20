import assert from "node:assert/strict";
import { globSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { enemyFactories } from "arkbattle/content/enemies/catalog.js";
import { createSpawnResolver, supportedIds } from "arkbattle/content/enemies/resolver.js";
import { selectEnemyData } from "arkbattle/data/enemy-database.js";

async function familyModules() {
    const root = fileURLToPath(import.meta.resolve("arkbattle/content/enemies"));
    const modules = new Map();
    for (const file of globSync("*/*/unit.js", { cwd: root }).sort()) {
        const directory = path.dirname(file).split(path.sep);
        if (directory[0] === "common" || directory[0] === "mechanics") continue;
        const specifier = "arkbattle/content/enemies/" + directory.join("/");
        const parameters = await import(`${specifier}/parameters.js`);
        const family = { specifier, ids: [], records: new Map() };
        for (const id of supportedIds(parameters)) {
            assert(!modules.has(id), `Duplicate enemy ${id}`);
            modules.set(id, family);
        }
    }
    return modules;
}

function collectLevels(database, id, factory, records) {
    // Resolving each selectable level also visits every possible summon, including nested ones.
    const resolve = createSpawnResolver(
        {
            get(key) {
                const record = database.get(key);
                records.set(key, record);
                return record;
            },
        },
        factory,
    );
    const levels = database.get(id).Value.map(({ level }) => level);
    for (const level of levels) {
        try {
            resolve({ id, level, overwrittenData: null });
        } catch (error) {
            throw new Error(`${id} level ${level}: ${error.message}`, { cause: error });
        }
    }
    return levels.sort((a, b) => a - b);
}

export async function prepareEnemies(database, attr, required) {
    const modules = await familyModules();
    const families = new Set();
    const enemies = [];
    const available = new Set();
    for (const [id, record] of database) {
        const factory = enemyFactories.get(id);
        // Iron lampstand only appears after a lantern dies.
        if (!factory || id === "enemy_1210_msfden_2") continue;
        const family = modules.get(id);
        assert(family, `Missing enemy module for ${id}`);
        const levels = collectLevels(database, id, factory, family.records);
        const { fields } = selectEnemyData(record, 0);
        const fly = attr[id]?.isFlyEnemy ?? fields.motion === "FLY";
        assert(typeof fields.name === "string" && fields.name.length, `${id}: missing name`);
        if (fields.motion != null) assert.equal(fields.motion, fly ? "FLY" : "WALK", id);
        enemies.push({ id, label: fields.name, fly, levels });
        family.ids.push(id);
        families.add(family);
        if (levels.includes(0)) available.add(id);
    }
    for (const id of required) assert(available.has(id), `${id}: missing preset level 0`);
    return { enemies, families };
}
