import { loaders } from "virtual:sandbox-enemies";
import type { EnemyResolver } from "arkbattle/content/enemies/resolver.js";
import { parseRouteDefinition, type Route } from "arkbattle/content/level/route.js";
import type { State as BattleState } from "arkbattle/core/battle/index.js";
import { path } from "arkbattle/core/battlefield/navigation/query.js";
import type { TilePosition } from "arkbattle/core/geometry/coordinate.js";
import type { Spawn } from "arkbattle/core/battle/schedule/index.js";
import * as rng from "arkbattle/core/common/rng.js";
import { secondsToTicks } from "arkbattle/core/tick.js";
import { sandboxData } from "virtual:sandbox-data";
import type { EnemyGroup, Template } from "./data.js";

export interface WaveRow {
    readonly id: number;
    readonly enemyId: string;
    readonly level: number;
    readonly count: number;
    readonly time: number;
    readonly interval: number;
    readonly routeIndex: number;
}

export interface CustomWave {
    readonly templateId: string;
    readonly groupId: string;
    readonly rows: readonly WaveRow[];
}

export const enemies = new Map(sandboxData.enemies.map((enemy) => [enemy.id, enemy]));

export function compatible(template: Template, group: EnemyGroup): boolean {
    return group.firstHalf ? template.round <= 7 : template.round > 7;
}

export function routeLabel(route: Route, index: number): string {
    return `${route.plan.startPosition[1] === 0 ? "下路" : "上路"} · ${route.mode === "WALK" ? "地面" : "飞行"} #${index}`;
}

export function routesFor(template: Template): Route[] {
    return template.routes.map((raw) => parseRouteDefinition(raw));
}

export function routePoints(battle: BattleState, { plan, mode }: Route): TilePosition[] {
    let from = plan.startPosition;
    const tiles = [from];
    for (const point of [...plan.checkpoints, plan.destination]) {
        if (!point || !("position" in point)) {
            continue;
        }
        const segment = path(battle.battlefield.navigation, mode, from, point.position);
        if (!segment) {
            throw new Error("此路线在当前地图无法通行，请重新选择路线");
        }
        tiles.push(...Array.from(segment).slice(1));
        from = point.position;
    }
    return tiles;
}

// Navigation smooths straight runs to their endpoints. The board highlights individual cells.
export function routeTiles(battle: BattleState, route: Route): TilePosition[] {
    const points = routePoints(battle, route);
    const tiles = new Map<string, TilePosition>();
    let [x, y] = route.plan.startPosition;
    for (const [toX, toY] of points) {
        const dx = toX - x;
        const dy = toY - y;
        let nextX = Math.abs(dy);
        let nextY = Math.abs(dx);
        tiles.set(`${x},${y}`, [x, y]);
        while (x !== toX || y !== toY) {
            const crossX = nextX <= nextY;
            const crossY = nextY <= nextX;
            if (crossX) {
                x += Math.sign(dx);
                nextX += 2 * Math.abs(dy);
            }
            if (crossY) {
                y += Math.sign(dy);
                nextY += 2 * Math.abs(dx);
            }
            tiles.set(`${x},${y}`, [x, y]);
        }
    }
    return [...tiles.values()];
}

function replacementCount(original: string, count: number, replacement: string): number {
    const f = Math.fround;
    const total = f(f(count * sandboxData.power[original]!) / sandboxData.factors[original]!);
    const unit = f(sandboxData.power[replacement]! / sandboxData.factors[replacement]!);
    if (unit <= 0) {
        return 1;
    }
    const ratio = f(total / unit);
    const lower = Math.floor(ratio);
    const rounded = ratio - lower === 0.5 ? lower + (lower % 2) : Math.round(ratio);
    return Math.max(1, Math.min(5, rounded));
}

export function referenceRows(
    template: Template,
    group: EnemyGroup,
    routes: readonly Route[],
    seed: number,
): WaveRow[] {
    const normal = rng.int(seed, group.normal.length);
    const elite = rng.int(normal.state, group.elite.length);
    const slots = {
        normal: group.normal[normal.value]!,
        elite: group.elite[elite.value]!,
        special: group.id,
    };
    const rows: WaveRow[] = [];
    for (const [id, action] of template.actions.entries()) {
        const { time, routeIndex, slot } = action;
        if (slot === null) {
            rows.push({
                id,
                time,
                routeIndex,
                enemyId: action.enemyId,
                level: 0,
                count: action.count,
                interval: action.interval,
            });
            continue;
        }
        if ((routes[routeIndex]!.mode === "FLY") !== group.fly) {
            continue;
        }
        const enemyId = slots[slot];
        const count = replacementCount(action.enemyId, action.count, enemyId);
        const window = action.count * action.interval;
        const interval = count === 1 ? 0 : Math.max(window / count, 0.05 * window);
        rows.push({ id, time, routeIndex, enemyId, level: 0, count, interval });
    }
    return rows;
}

export function rowIssue(row: WaveRow, routes: readonly Route[]): string | null {
    const enemy = enemies.get(row.enemyId);
    if (!enemy) {
        return "请选择可独立出场的敌人";
    }
    if (!enemy.levels.includes(row.level)) {
        return "该敌人不支持此等级";
    }
    if (!Number.isSafeInteger(row.count) || row.count <= 0) {
        return "数量须为正整数";
    }
    const last = row.time + (row.count - 1) * row.interval;
    if (
        row.time < 0 ||
        row.interval < 0 ||
        !Number.isFinite(last) ||
        !Number.isSafeInteger(secondsToTicks(last))
    ) {
        return "请输入有效的非负首发时间和间隔";
    }
    const route = routes[row.routeIndex];
    if (!route) {
        return "请选择一条路线";
    }
    if (enemy.fly !== (route.mode === "FLY")) {
        return enemy.fly ? "请改用飞行路线" : "请改用地面路线";
    }
    return null;
}

async function loadEnemies(rows: readonly WaveRow[], routes: readonly Route[]) {
    if (rows.length === 0) {
        throw new Error("出怪表至少需要一组敌人");
    }
    let count = 0;
    for (const [order, row] of rows.entries()) {
        count += row.count;
        const issue =
            rowIssue(row, routes) ?? (count > 10000 ? "单场沙盒最多展开 10000 名敌人" : null);
        if (issue) {
            throw new Error(`第 ${order + 1} 组 · ${issue}`);
        }
    }

    const ids = new Set(rows.map((row) => row.enemyId));
    const resolvers = new Map<string, EnemyResolver>();
    await Promise.all(
        Array.from(ids, async (id) => {
            const load = loaders.get(id);
            if (!load) {
                throw new Error(`未知敌人 ${id}`);
            }
            try {
                const { resolveEnemy } = await load();
                resolvers.set(id, resolveEnemy);
            } catch (cause) {
                throw new Error(`加载敌人失败 · ${enemies.get(id)!.label} (${id})`, { cause });
            }
        }),
    );
    return resolvers;
}

export async function expandRows(
    rows: readonly WaveRow[],
    routes: readonly Route[],
): Promise<Spawn[]> {
    const resolvers = await loadEnemies(rows, routes);
    const entries: Spawn[] = [];
    for (const [order, row] of rows.entries()) {
        try {
            const resolveEnemy = resolvers.get(row.enemyId)!;
            const { mode, plan, spawnOffset, spawnRandomRange } = routes[row.routeIndex]!;
            const { definition, notCountInTotal, lifePointLoss } = resolveEnemy({
                id: row.enemyId,
                level: row.level,
                overwrittenData: null,
            });
            for (let i = 0; i < row.count; i++) {
                entries.push({
                    definition,
                    mode,
                    plan,
                    offset: spawnOffset,
                    randomRange: spawnRandomRange,
                    atTick: secondsToTicks(row.time + i * row.interval),
                    order,
                    wait: notCountInTotal ? "NONE" : "WAVE",
                    statistics: notCountInTotal ? null : "NORMAL",
                    lifePointLoss,
                });
            }
        } catch (error) {
            throw new Error(
                `第 ${order + 1} 组 · ${error instanceof Error ? error.message : String(error)}`,
                { cause: error },
            );
        }
    }
    return entries.sort((a, b) => a.atTick - b.atTick || a.order - b.order);
}
