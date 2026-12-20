import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { operatorCatalog } from "./operator-catalog.mjs";

const DATA = "virtual:sandbox-data";
const CONTENT = "virtual:arkbattle-content";
const PREFIX = "\0" + CONTENT + "/";

async function resolveSandboxData(repoRoot) {
    const gamedataDir = path.join(repoRoot, "assets/arknights-game-data/zh_CN/gamedata");
    const characterTablePath = path.join(gamedataDir, "excel/character_table.json");
    if (!existsSync(characterTablePath)) {
        throw new Error(
            `Missing Arknights game tables at ${characterTablePath}. ` +
                `Initialize this worktree's pinned submodule via: git submodule update --init assets/arknights-game-data`,
        );
    }

    const { loadTables, loadEnemyDatabase } = await import("arkbattle/data/load.js");
    const excelUrl = pathToFileURL(path.join(gamedataDir, "excel") + path.sep);
    const enemyDbUrl = pathToFileURL(
        path.join(gamedataDir, "levels/enemydata/enemy_database.json"),
    );
    const [tables, enemyDb] = await Promise.all([
        loadTables(excelUrl),
        loadEnemyDatabase(enemyDbUrl),
    ]);

    const { prepareSandbox } = await import("./sandbox-prepare.mjs");
    const { data, build } = await prepareSandbox(excelUrl, tables, enemyDb);
    const catalog = operatorCatalog(tables, build.operatorModules);
    return { data, catalog, modules: build.modules };
}

export function sandboxDataPlugin(repoRoot = path.resolve(import.meta.dirname, "../..")) {
    let cachedCode = null;

    return {
        name: "arkbattle-sandbox-data",
        resolveId(id, importer) {
            if (id === DATA) return "\0" + DATA;
            if (id === CONTENT) return PREFIX + "index.mjs";
            if (importer?.startsWith(PREFIX) && id.startsWith("./")) {
                return PREFIX + id.slice(2);
            }
            return null;
        },
        async load(id) {
            if (id !== "\0" + DATA && !id.startsWith(PREFIX)) return null;
            cachedCode ??= resolveSandboxData(repoRoot).catch((error) => {
                cachedCode = null;
                throw error;
            });
            const { data, catalog, modules } = await cachedCode;
            if (id === "\0" + DATA) return `export const sandboxData = ${JSON.stringify(data)};\n`;
            const file = id.slice(PREFIX.length);
            const source = modules.get(file);
            return file === "index.mjs"
                ? source + `export const catalog = ${JSON.stringify(catalog)};\n`
                : (source ?? null);
        },
    };
}
