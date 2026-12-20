import type { JsonObject } from "../data/json.js";
import type { Tables } from "../data/tables.js";
import type { EnemyResolver } from "./enemies/resolver.js";
import type { FieldSources } from "./level/create.js";
import type { OperatorConfiguration, ResolvedOperator } from "./operators/resolver.js";

export interface Operator {
    readonly tables: Tables;
    resolve(configuration: OperatorConfiguration): ResolvedOperator;
}

export interface PreparedLevel {
    readonly level: JsonObject;
    readonly sources: FieldSources;
}

export interface Content {
    readonly version: string;
    readonly operatorIds: readonly string[];
    readonly enemyIds: readonly string[];
    readonly levelIds: readonly string[];
    assertVersion(expected: string): void;
    loadOperator(id: string): Promise<Operator>;
    loadEnemies(ids: readonly string[]): Promise<EnemyResolver>;
    loadLevel(id: string): Promise<PreparedLevel>;
}

type Loaders<T> = ReadonlyMap<string, () => Promise<{ readonly default: T }>>;

function required<T>(items: ReadonlyMap<string, T>, kind: string, id: string): T {
    const item = items.get(id);
    if (item === undefined) {
        throw new RangeError(`unknown ${kind} ${id}`);
    }

    return item;
}

export function createContent(
    version: string,
    operators: Loaders<Operator>,
    enemies: Loaders<EnemyResolver>,
    levels: Loaders<PreparedLevel>,
): Content {
    return {
        version,
        operatorIds: [...operators.keys()],
        enemyIds: [...enemies.keys()],
        levelIds: [...levels.keys()],
        assertVersion(expected) {
            if (version !== expected) {
                throw new Error(
                    `content version mismatch: expected ${expected}, loaded ${version}`,
                );
            }
        },
        async loadOperator(id) {
            return (await required(operators, "operator", id)()).default;
        },
        async loadLevel(id) {
            return (await required(levels, "level", id)()).default;
        },
        async loadEnemies(ids) {
            const entries = await Promise.all(
                [...new Set(ids)].map(async (id) => {
                    const module = await required(enemies, "enemy", id)();

                    return [id, module.default] as const;
                }),
            );
            const resolved = new Map(entries);

            return (reference) => required(resolved, "loaded enemy", reference.id)(reference);
        },
    };
}
