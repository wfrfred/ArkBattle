import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { prepareOperators } from "./operator-catalog.mjs";

const DATA = "virtual:sandbox-data";
const OPERATORS = "virtual:sandbox-operators";
const SHARED = `${OPERATORS}/shared`;

function isSandboxModule(id) {
    return id === DATA || id === OPERATORS || id.startsWith(`${OPERATORS}/`);
}

function operatorIndex(operators) {
    const catalog = [];
    const loaders = [];
    for (const [id, { option }] of operators) {
        catalog.push(option);
        const source = JSON.stringify(`${OPERATORS}/${id}`);
        loaders.push(`[${JSON.stringify(id)}, () => import(${source})]`);
    }
    return (
        `export const catalog = ${JSON.stringify(catalog)};\n` +
        `export const loaders = new Map([\n${loaders.join(",\n")}\n]);\n`
    );
}

const omittedFields = new Set([
    "description",
    "uniEquipDesc",
    "itemCost",
    "evolveCost",
    "lvlUpCost",
    "levelUpCost",
]);

function operatorModule({ specifier, tokenId, hasRosterEffects, tables }) {
    const data = JSON.stringify(tables, (key, value) =>
        omittedFields.has(key) ? undefined : value,
    );
    return (
        `import { ranges, favor } from "${SHARED}";\n` +
        `export { resolve${tokenId ? ", tokenId" : ""} } from "${specifier}/parameters.js";\n` +
        `export { create, createCard } from "${specifier}/unit.js";\n` +
        (hasRosterEffects
            ? `export { createRosterEffects } from "${specifier}/talent.js";\n`
            : "") +
        `export const tables = { ranges, favor, ...JSON.parse(${JSON.stringify(data)}) };\n`
    );
}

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
    const [data, operators] = await Promise.all([
        prepareSandbox(excelUrl, tables, enemyDb),
        prepareOperators(repoRoot, tables),
    ]);
    const modules = new Map([
        [
            DATA,
            `export const sandboxData = { ...${JSON.stringify(data)}, database: new Map(${JSON.stringify([...enemyDb])}) };\n`,
        ],
        [OPERATORS, operatorIndex(operators)],
        [
            SHARED,
            `export const ranges = ${JSON.stringify(tables.ranges)};\nexport const favor = ${JSON.stringify(tables.favor)};\n`,
        ],
    ]);
    for (const [id, operator] of operators) {
        modules.set(`${OPERATORS}/${id}`, operatorModule(operator));
    }
    return modules;
}

export function sandboxDataPlugin(repoRoot = path.resolve(import.meta.dirname, "..")) {
    let cachedCode = null;

    return {
        name: "arkbattle-sandbox-data",
        resolveId(id) {
            return isSandboxModule(id) ? `\0${id}` : null;
        },
        async load(id) {
            if (!id.startsWith("\0") || !isSandboxModule(id.slice(1))) {
                return null;
            }
            cachedCode ??= resolveSandboxData(repoRoot).catch((error) => {
                cachedCode = null;
                throw error;
            });
            return (await cachedCode).get(id.slice(1)) ?? null;
        },
    };
}
