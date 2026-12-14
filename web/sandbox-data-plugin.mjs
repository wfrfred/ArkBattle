import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const VIRTUAL_ID = "virtual:sandbox-data";
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

const OPERATOR_CONFIGS = [
    {
        key: "melantha",
        specifier: "arkbattle/content/operators/guard/dreadnought/melantha/parameters.js",
        config: { elite: 1, level: 55, potential: 6, trust: 100, module: null, skillIndex: 0, skillLevel: 7 },
    },
    {
        key: "mudrock",
        specifier: "arkbattle/content/operators/defender/juggernaut/mudrock/parameters.js",
        config: { elite: 2, level: 90, potential: 1, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
    {
        key: "gravel",
        specifier: "arkbattle/content/operators/specialist/executor/gravel/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
    {
        key: "roberta",
        specifier: "arkbattle/content/operators/supporter/artificer/roberta/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
    {
        key: "podenco",
        specifier: "arkbattle/content/operators/supporter/decel-binder/podenco/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
    {
        key: "cloudtrail",
        specifier: "arkbattle/content/operators/specialist/skyranger/cloudtrail/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
    {
        key: "utage",
        specifier: "arkbattle/content/operators/guard/soloblade/utage/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
    {
        key: "ethan",
        specifier: "arkbattle/content/operators/specialist/ambusher/ethan/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
    {
        key: "bubble",
        specifier: "arkbattle/content/operators/defender/protector/bubble/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
    {
        key: "cuora",
        specifier: "arkbattle/content/operators/defender/protector/cuora/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
    {
        key: "eyjafjalla",
        specifier: "arkbattle/content/operators/caster/core-caster/eyjafjalla/parameters.js",
        config: { elite: 2, level: 90, potential: 1, trust: 100, module: null, skillIndex: 2, skillLevel: 10 },
    },
    {
        key: "indigo",
        specifier: "arkbattle/content/operators/caster/mystic-caster/indigo/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
    {
        key: "frostleaf",
        specifier: "arkbattle/content/operators/guard/lord/frostleaf/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
    {
        key: "earthspirit",
        specifier: "arkbattle/content/operators/supporter/decel-binder/earthspirit/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
    {
        key: "click",
        specifier: "arkbattle/content/operators/caster/mech-accord-caster/click/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
    {
        key: "chestnut",
        specifier: "arkbattle/content/operators/medic/wandering-medic/chestnut/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
    {
        key: "jackie",
        specifier: "arkbattle/content/operators/guard/fighter/jackie/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
    {
        key: "estelle",
        specifier: "arkbattle/content/operators/guard/centurion/estelle/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
    {
        key: "mousse",
        specifier: "arkbattle/content/operators/guard/arts-fighter/mousse/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 0, skillLevel: 10 },
    },
    {
        key: "matterhorn",
        specifier: "arkbattle/content/operators/defender/protector/matterhorn/parameters.js",
        config: { elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex: 1, skillLevel: 10 },
    },
];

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
    const enemyDbUrl = pathToFileURL(path.join(gamedataDir, "levels/enemydata/enemy_database.json"));
    const [tables, enemyDb] = await Promise.all([loadTables(excelUrl), loadEnemyDatabase(enemyDbUrl)]);

    const operators = {};
    const skillSlots = {};
    for (const item of OPERATOR_CONFIGS) {
        const mod = await import(item.specifier);
        operators[item.key] = mod.resolve(item.config, tables);
        const skillId = tables.characters[mod.operatorId]?.skills?.[item.config.skillIndex]?.skillId;
        if (typeof skillId === "string") {
            skillSlots[mod.operatorId] = { skillId, slot: item.config.skillIndex };
        }
    }

    const [{ selectEnemyData }, houndParams, crossbowmanParams] = await Promise.all([
        import("arkbattle/data/enemy-database.js"),
        import("arkbattle/content/enemies/hound/parameters.js"),
        import("arkbattle/content/enemies/crossbowman/parameters.js"),
    ]);

    const enemies = {
        hound: houndParams.resolve(selectEnemyData(enemyDb.get(houndParams.enemyId), 0)),
        crossbowman: crossbowmanParams.resolve(selectEnemyData(enemyDb.get(crossbowmanParams.enemyId), 0)),
    };

    return { operators, enemies, skillSlots };
}

export function sandboxDataPlugin(repoRoot = path.resolve(import.meta.dirname, "..")) {
    let cachedCode = null;

    return {
        name: "arkbattle-sandbox-data",
        resolveId(id) {
            return id === VIRTUAL_ID ? RESOLVED_ID : null;
        },
        async load(id) {
            if (id !== RESOLVED_ID) {
                return null;
            }
            if (cachedCode === null) {
                const resolved = await resolveSandboxData(repoRoot);
                cachedCode =
                    `export const sandboxOperators = ${JSON.stringify(resolved.operators)};\n` +
                    `export const sandboxEnemies = ${JSON.stringify(resolved.enemies)};\n` +
                    `export const sandboxSkillSlots = ${JSON.stringify(resolved.skillSlots)};\n`;
            }

            return cachedCode;
        },
    };
}
