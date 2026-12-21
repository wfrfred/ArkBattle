import { useEffect, useState } from "preact/hooks";
import { effectiveMap } from "arkbattle/core/battlefield/navigation/query.js";
import { sandboxData } from "virtual:sandbox-data";
import type { State as BattleState } from "arkbattle/core/battle/index.js";
import { previewBattle, type PreviewPlan } from "./scenario.js";
import { enemies, routeLabel, routeSegments, rowIssue, type WaveRow } from "./waves.js";

function RoutePreview({ plan, index }: { plan: PreviewPlan; index: number }) {
    const [preview, setPreview] = useState<BattleState | string | null>(null);
    useEffect(() => {
        let active = true;
        setPreview(null);
        void previewBattle(plan).then(
            (state) => {
                if (active) {
                    setPreview(state);
                }
            },
            (error: unknown) => {
                if (active) {
                    setPreview(error instanceof Error ? error.message : String(error));
                }
            },
        );
        return () => {
            active = false;
        };
    }, [plan]);
    if (preview === null) {
        return <span>加载地图…</span>;
    }
    if (typeof preview === "string") {
        return <span role="alert">{preview}</span>;
    }
    const route = plan.routes[index]!;
    const map = effectiveMap(preview.battlefield.navigation, "WALK");
    const segments = routeSegments(preview, route);
    return (
        <svg viewBox={`0 0 ${map.columns} ${map.rows}`} aria-label={routeLabel(route, index)}>
            {map.cells.map((cell, i) => (
                <rect
                    key={i}
                    x={i % map.columns}
                    y={map.rows - Math.floor(i / map.columns) - 1}
                    width="0.95"
                    height="0.95"
                    fill={cell.passable ? "#344556" : "#152232"}
                />
            ))}
            {segments.map((tiles, index) => (
                <polyline
                    key={index}
                    points={tiles.map(([x, y]) => `${x + 0.5},${map.rows - y - 0.5}`).join(" ")}
                    stroke="#fbbf65"
                    stroke-width="0.15"
                    fill="none"
                    stroke-linejoin="round"
                />
            ))}
            {[segments[0]![0]!, segments.at(-1)!.at(-1)!].map(([x, y], i) => (
                <circle
                    key={i}
                    cx={x + 0.5}
                    cy={map.rows - y - 0.5}
                    r="0.32"
                    fill={i ? "#49cafa" : "#fc7474"}
                />
            ))}
        </svg>
    );
}

const fields = [
    ["count", "数量"],
    ["time", "首发 / 秒"],
    ["interval", "间隔 / 秒"],
] as const;

export function WaveEditor({
    plan,
    rows,
    edited,
    update,
    restore,
}: {
    plan: PreviewPlan;
    rows: readonly WaveRow[];
    edited: boolean;
    update: (rows: WaveRow[]) => void;
    restore: () => void;
}) {
    const { routes, template, group } = plan;
    const [active, setActive] = useState(rows[0]?.id);
    const [query, setQuery] = useState("");
    const current = rows.find((row) => row.id === active) ?? rows[0];
    const search = query.trim().toLowerCase();
    const matches = sandboxData.enemies.filter(
        (enemy) => enemy.label.toLowerCase().includes(search) || enemy.id.includes(search),
    );

    function insert(row: Omit<WaveRow, "id">, index: number) {
        const id = Math.max(-1, ...rows.map((item) => item.id)) + 1;
        update([...rows.slice(0, index), { ...row, id }, ...rows.slice(index)]);
        setActive(id);
    }

    function add() {
        const enemy = matches[0]!;
        const routeIndex = routes.findIndex((route) => enemy.fly === (route.mode === "FLY"));
        insert(
            {
                enemyId: enemy.id,
                level: enemy.levels[0]!,
                routeIndex,
                count: 1,
                time: current?.time ?? 0,
                interval: 1,
            },
            rows.length,
        );
    }

    return (
        <section class="ark-editor">
            <div class="ark-editor-tools">
                {current && (
                    <RoutePreview key={plan.map.id} plan={plan} index={current.routeIndex} />
                )}
                <div>
                    <strong>
                        {edited ? "自定义 · 已锁定" : "参考波次"} · {rows.length} 组
                    </strong>
                    <p>
                        第 {template.round} 回合 · {group.label}
                    </p>
                    {current && (
                        <span>{routeLabel(routes[current.routeIndex]!, current.routeIndex)}</span>
                    )}
                </div>
                <div class="ark-search">
                    <input
                        type="search"
                        placeholder="按名称或 ID 筛选敌人"
                        aria-label="筛选敌人"
                        value={query}
                        onInput={(e) => {
                            setQuery(e.currentTarget.value);
                        }}
                    />
                    <span>{matches.length} 个候选</span>
                    <button class="ark-btn" disabled={!matches.length} onClick={add}>
                        添加一组
                    </button>
                    <button class="ark-btn" disabled={!edited} onClick={restore}>
                        恢复模板
                    </button>
                </div>
            </div>
            <div class="ark-table-scroll">
                <table>
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>敌人</th>
                            <th>等级</th>
                            {fields.map(([key, label]) => (
                                <th key={key}>{label}</th>
                            ))}
                            <th>路线</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    {rows.map((row, index) => {
                        const enemy = enemies.get(row.enemyId)!;
                        const issue = rowIssue(row, routes);
                        const choices = matches.includes(enemy) ? matches : [enemy, ...matches];
                        const change = (patch: Partial<WaveRow>) => {
                            update(
                                rows.map((item) => (item === row ? { ...row, ...patch } : item)),
                            );
                        };
                        return (
                            <tbody
                                key={row.id}
                                class={row === current ? "is-current" : ""}
                                onPointerEnter={() => {
                                    setActive(row.id);
                                }}
                                onFocusIn={() => {
                                    setActive(row.id);
                                }}
                            >
                                <tr>
                                    <th>{index + 1}</th>
                                    <td>
                                        <select
                                            aria-label="敌人"
                                            title={row.enemyId}
                                            value={row.enemyId}
                                            onChange={(e) => {
                                                const next = enemies.get(e.currentTarget.value)!;
                                                change({
                                                    enemyId: next.id,
                                                    level: next.levels[0]!,
                                                });
                                            }}
                                        >
                                            {choices.map((item) => (
                                                <option key={item.id} value={item.id}>
                                                    {item.label} · {item.fly ? "空" : "地"} ·{" "}
                                                    {item.id}
                                                </option>
                                            ))}
                                        </select>
                                    </td>
                                    <td>
                                        <select
                                            aria-label="等级"
                                            value={row.level}
                                            onChange={(e) => {
                                                change({ level: Number(e.currentTarget.value) });
                                            }}
                                        >
                                            {enemy.levels.map((level) => (
                                                <option key={level} value={level}>
                                                    {level}
                                                </option>
                                            ))}
                                        </select>
                                    </td>
                                    {fields.map(([key, label]) => (
                                        <td key={key}>
                                            <input
                                                type="number"
                                                aria-label={label}
                                                min={key === "count" ? 1 : 0}
                                                step={key === "count" ? 1 : "any"}
                                                value={Number.isNaN(row[key]) ? "" : row[key]}
                                                onInput={(e) => {
                                                    change({
                                                        [key]: e.currentTarget.valueAsNumber,
                                                    });
                                                }}
                                            />
                                        </td>
                                    ))}
                                    <td>
                                        <select
                                            aria-label="路线"
                                            value={row.routeIndex}
                                            onChange={(e) => {
                                                change({
                                                    routeIndex: Number(e.currentTarget.value),
                                                });
                                            }}
                                        >
                                            {routes.map((route, i) => (
                                                <option key={i} value={i}>
                                                    {routeLabel(route, i)}
                                                </option>
                                            ))}
                                        </select>
                                    </td>
                                    <td>
                                        <button
                                            class="ark-link"
                                            onClick={() => {
                                                insert(row, index + 1);
                                            }}
                                        >
                                            复制
                                        </button>
                                        <button
                                            class="ark-link"
                                            onClick={() => {
                                                update(rows.filter((item) => item !== row));
                                            }}
                                        >
                                            删除
                                        </button>
                                    </td>
                                </tr>
                                {issue && (
                                    <tr>
                                        <td colSpan={8} role="alert">
                                            第 {index + 1} 组 · {issue}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        );
                    })}
                </table>
            </div>
        </section>
    );
}
