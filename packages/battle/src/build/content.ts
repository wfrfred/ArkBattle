import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { enemyFactories } from "../content/enemies/catalog.js";
import type { EnemyReference } from "../content/enemies/resolver.js";
import type { PreparedLevel } from "../content/loader.js";
import type { JsonObject } from "../data/json.js";
import type { Tables } from "../data/tables.js";
import { levelOverrides } from "./level.js";
import { prepareEnemies, type PreparedFamily } from "./enemies.js";
import { prepareOperators, type PreparedOperator } from "./operators.js";

export interface BuildOptions {
    readonly tables: Tables;
    readonly database: ReadonlyMap<string, JsonObject>;
    readonly operatorIds?: readonly string[];
    readonly enemyIds?: readonly string[];
    readonly enemyOverrides?: readonly EnemyReference[];
    readonly levels?: ReadonlyMap<string, PreparedLevel>;
}

export interface ContentBuild {
    readonly version: string;
    readonly modules: ReadonlyMap<string, string>;
    readonly operatorModules: ReadonlyMap<string, readonly string[]>;
    readonly enemyLevels: ReadonlyMap<string, readonly number[]>;
}

const omittedFields = new Set([
    "description",
    "uniEquipDesc",
    "itemCost",
    "evolveCost",
    "lvlUpCost",
    "levelUpCost",
]);

function json(value: unknown): string {
    return `JSON.parse(${JSON.stringify(JSON.stringify(value))})`;
}

function operatorModule({ specifier, tables }: PreparedOperator): string {
    const data = JSON.stringify(tables, (key, value: unknown) =>
        omittedFields.has(key) ? undefined : value,
    );

    return `import { createOperatorFactory } from "arkbattle/content/operators/resolver.js";
import * as parameters from "${specifier}/parameters.js";
import * as unit from "${specifier}/unit.js";
import shared from "./shared.mjs";
const tables = { ...shared, ...JSON.parse(${JSON.stringify(data)}) };
const create = createOperatorFactory(parameters, unit);
export default { tables, resolve: (configuration) => create(configuration, tables) };
`;
}

function enemyModule({ specifier, records }: PreparedFamily): string {
    return `import { createSpawnResolver } from "arkbattle/content/enemies/resolver.js";
import { resolve } from "${specifier}/parameters.js";
import { create } from "${specifier}/unit.js";
const database = new Map(${json([...records])});
export default createSpawnResolver(database, (data, lookup) => create(resolve(data, lookup)));
`;
}

function loaders(paths: ReadonlyMap<string, string>): string {
    const entries = [...paths].map(
        ([id, file]) => `[${JSON.stringify(id)}, () => import("./${file}")]`,
    );

    return `new Map([\n${entries.join(",\n")}\n])`;
}

function versionOf(modules: ReadonlyMap<string, string>, index: string): string {
    const hash = createHash("sha256");
    const root = fileURLToPath(new URL("../", import.meta.url));

    for (const directory of ["core", "content", "data"]) {
        const paths = globSync(directory + "/**/*.js", { cwd: root })
            .map((file) => file.split(sep).join("/"))
            .sort();

        for (const file of paths) {
            hash.update(file)
                .update("\0")
                .update(readFileSync(join(root, file)))
                .update("\0");
        }
    }

    for (const [file, source] of modules) {
        hash.update(file).update("\0").update(source).update("\0");
    }

    return hash.update(index).digest("hex");
}

export async function buildContent(options: BuildOptions): Promise<ContentBuild> {
    const { tables, database } = options;
    const enemyIds = new Set(options.enemyIds ?? enemyFactories.keys());
    const overrides = levelOverrides(options.levels?.values() ?? [], enemyIds);
    const [operators, families] = await Promise.all([
        prepareOperators(tables, options.operatorIds),
        prepareEnemies(database, enemyIds, [...overrides, ...(options.enemyOverrides ?? [])]),
    ]);
    const modules = new Map<string, string>();
    const operatorPaths = new Map<string, string>();
    const enemyPaths = new Map<string, string>();
    const levelPaths = new Map<string, string>();
    const operatorModules = new Map<string, readonly string[]>();
    const enemyLevels = new Map<string, readonly number[]>();

    if (operators.size > 0) {
        const { ranges, favor } = tables;
        modules.set("shared.mjs", `export default ${json({ ranges, favor })};\n`);
    }

    for (const [id, operator] of operators) {
        const file = `operator-${operatorPaths.size}.mjs`;
        modules.set(file, operatorModule(operator));
        operatorPaths.set(id, file);
        operatorModules.set(id, operator.moduleIds);
    }

    for (const [i, family] of families.entries()) {
        const file = `enemy-${i}.mjs`;
        modules.set(file, enemyModule(family));

        for (const [id, levels] of family.levels) {
            enemyPaths.set(id, file);
            enemyLevels.set(id, levels);
        }
    }

    for (const [id, level] of options.levels ?? []) {
        const file = `level-${levelPaths.size}.mjs`;
        modules.set(file, `export default ${json(level)};\n`);
        levelPaths.set(id, file);
    }

    const index = [operatorPaths, enemyPaths, levelPaths].map(loaders).join(",\n");
    const version = versionOf(modules, index);
    modules.set(
        "index.mjs",
        `import { createContent } from "arkbattle/content/loader.js";
export const content = createContent("${version}", ${index});
`,
    );

    return { version, modules, operatorModules, enemyLevels };
}

export async function writeContent(directory: string, options: BuildOptions): Promise<string> {
    const build = await buildContent(options);
    await mkdir(directory, { recursive: true });

    for (const [file, code] of build.modules) {
        await writeFile(join(directory, file), code);
    }

    await writeFile(
        join(directory, "index.d.mts"),
        'export declare const content: import("arkbattle/content/loader.js").Content;\n',
    );
    await writeFile(
        join(directory, "manifest.json"),
        JSON.stringify({
            version: build.version,
            operators: Object.fromEntries(build.operatorModules),
            enemies: Object.fromEntries(build.enemyLevels),
            levels: [...(options.levels?.keys() ?? [])],
        }),
    );

    return build.version;
}
