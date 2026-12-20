import { globSync } from "node:fs";
import { dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { assertNonnegativeSafeInteger } from "../core/common/assert.js";
import { enemyFactories } from "../content/enemies/catalog.js";
import {
    createSpawnResolver,
    supportedIds,
    type EnemyIds,
    type EnemyReference,
} from "../content/enemies/resolver.js";
import { denseArray, record, type JsonObject } from "../data/json.js";

export interface PreparedFamily {
    readonly specifier: string;
    readonly levels: ReadonlyMap<string, readonly number[]>;
    readonly records: ReadonlyMap<string, JsonObject>;
}

async function familyModules() {
    const root = new URL("../content/enemies/", import.meta.url);
    const modules = new Map<string, string>();

    for (const file of globSync("*/*/unit.js", { cwd: fileURLToPath(root) }).sort()) {
        const directory = dirname(file).split(sep);
        if (directory[0] === "common" || directory[0] === "mechanics") {
            continue;
        }

        const path = directory.join("/");
        const parameters = (await import(new URL(path + "/parameters.js", root).href)) as EnemyIds;

        for (const id of supportedIds(parameters)) {
            if (modules.has(id)) {
                throw new RangeError(`duplicate enemy module ${id}`);
            }

            modules.set(id, "arkbattle/content/enemies/" + path);
        }
    }

    return modules;
}

export async function prepareEnemies(
    database: ReadonlyMap<string, JsonObject>,
    ids: ReadonlySet<string>,
    overrides: readonly EnemyReference[] = [],
): Promise<readonly PreparedFamily[]> {
    const modules = await familyModules();
    const byEnemy = new Map<string, EnemyReference[]>();

    for (const reference of overrides) {
        if (!ids.has(reference.id)) {
            throw new RangeError(`enemy override outside selected content ${reference.id}`);
        }

        const group = byEnemy.get(reference.id) ?? [];
        group.push(reference);
        byEnemy.set(reference.id, group);
    }

    const families = new Map<
        string,
        {
            levels: Map<string, number[]>;
            records: Map<string, JsonObject>;
        }
    >();

    for (const id of ids) {
        const factory = enemyFactories.get(id);
        const specifier = modules.get(id);
        if (!factory || !specifier) {
            throw new RangeError(`unsupported enemy content ${id}`);
        }

        const family = families.get(specifier) ?? {
            levels: new Map<string, number[]>(),
            records: new Map<string, JsonObject>(),
        };
        families.set(specifier, family);

        // A derived enemy can itself construct other summons. Follow the same lookups as a real spawn.
        const resolve = createSpawnResolver(
            {
                get(key) {
                    const entry = database.get(key);
                    if (entry !== undefined) {
                        family.records.set(key, entry);
                    }

                    return entry;
                },
            },
            factory,
        );
        const entry = record(database.get(id), `enemy database record ${id}`);
        const levels = denseArray(entry.Value, `enemy levels ${id}`).map((raw) => {
            const { level } = record(raw, "enemy level");
            assertNonnegativeSafeInteger(level, "enemy level");
            resolve({ id, level, overwrittenData: null });

            return level;
        });
        family.levels.set(
            id,
            levels.sort((a, b) => a - b),
        );

        for (const reference of byEnemy.get(id) ?? []) {
            resolve(reference);
        }
    }

    return [...families].map(([specifier, family]) => ({ specifier, ...family }));
}
