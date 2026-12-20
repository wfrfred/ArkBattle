import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { sandboxData } from "virtual:sandbox-data";
import { Artwork } from "./Artwork.js";
import type { SandboxController } from "./controller.js";
import {
    configureScenario,
    previewScenario,
    randomSeed,
    type SandboxScenario,
} from "./scenario.js";
import { compatible, enemies, routeLabel, routeTiles, type WaveRow } from "./waves.js";
import { WaveEditor } from "./WaveEditor.js";

const pages = { scene: "场景", waves: "出怪表" };
export type SetupPage = keyof typeof pages;

function useScenarioLoad(scenario: SandboxScenario, apply: (next: SandboxScenario) => void) {
    const pending = useRef<symbol | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useLayoutEffect(() => {
        setLoading(false);
        setError("");
        return () => {
            pending.current = null;
        };
    }, [scenario]);

    function clear() {
        pending.current = null;
        setLoading(false);
        setError("");
    }

    async function load(options: SandboxScenario["options"]) {
        if (pending.current) {
            return;
        }
        setLoading(true);
        setError("");
        const request = Symbol();
        pending.current = request;
        try {
            const next = await configureScenario(options, scenario.plan.squad);
            if (pending.current === request) {
                apply(next);
            }
        } catch (cause) {
            if (pending.current === request) {
                setError(
                    (cause instanceof Error ? cause.message : String(cause)) || "场景加载失败",
                );
            }
        } finally {
            if (pending.current === request) {
                pending.current = null;
                setLoading(false);
            }
        }
    }

    return { loading, error, clear, load };
}

function Composition({ rows }: { rows: readonly WaveRow[] }) {
    const counts = new Map<string, number>();
    for (const row of rows) {
        counts.set(row.enemyId, (counts.get(row.enemyId) ?? 0) + row.count);
    }
    return (
        <ul class="ark-composition">
            {Array.from(counts, ([id, count]) => (
                <li key={id} title={id}>
                    <Artwork kind="enemy" id={id} />
                    <span>{enemies.get(id)?.fly ? "空" : "地"}</span>
                    {enemies.get(id)?.label ?? id}
                    <b>× {Number.isFinite(count) ? count : "—"}</b>
                </li>
            ))}
        </ul>
    );
}

export function Briefing({
    scenario,
    controller,
    open,
    replace,
}: {
    scenario: SandboxScenario;
    controller: SandboxController;
    open: (page: SetupPage) => void;
    replace: (next: SandboxScenario) => void;
}) {
    const { options, plan } = scenario;
    const { map, template, group, rows, routes } = plan;
    const [highlight, setHighlight] = useState<number | null>(null);
    const dialog = useRef<HTMLDialogElement>(null);
    const { loading, error, clear, load } = useScenarioLoad(scenario, replace);

    useLayoutEffect(() => {
        if (loading) {
            dialog.current?.showModal();
        } else {
            dialog.current?.close();
        }
    }, [loading]);

    const used = Array.from(new Set(rows.map((row) => row.routeIndex)));

    function showRoute(index: number | null) {
        setHighlight(index);
        controller.previewRoute(
            index === null ? [] : routeTiles(controller.currentState(), routes[index]!),
        );
    }

    return (
        <aside class="ark-briefing">
            <div class="ark-section-title">
                <strong>敌情预览</strong>
                <span>第 {template.round} 回合</span>
            </div>
            <h2>{options.custom ? "自定义出怪" : group.label}</h2>
            <p>
                {new Set(used.map((index) => routes[index]!.plan.startPosition.join())).size} 个入口
                · {rows.length} 组 · {plan.entries.length} 名敌人
            </p>
            {map.notes.map((note) => (
                <small class="ark-note" key={note}>
                    {note}
                </small>
            ))}
            <Composition rows={rows} />
            <div class="ark-route-header">
                <span>路线预览</span>
                <span>首发 {Math.min(...rows.map((row) => row.time))} 秒</span>
            </div>
            <div
                class="ark-route-list"
                onPointerLeave={() => {
                    showRoute(null);
                }}
            >
                {used.map((index) => (
                    <button
                        class={highlight === index ? "ark-btn ark-btn-active" : "ark-btn"}
                        key={index}
                        onFocus={() => {
                            showRoute(index);
                        }}
                        onBlur={() => {
                            showRoute(null);
                        }}
                        onPointerEnter={() => {
                            showRoute(index);
                        }}
                        onClick={() => {
                            showRoute(index);
                        }}
                    >
                        {routeLabel(routes[index]!, index)}
                    </button>
                ))}
            </div>
            <button
                class="ark-btn ark-btn-full"
                onClick={() => {
                    open("waves");
                }}
            >
                查看时间表 · 编辑出怪
            </button>
            <div class="ark-seed">
                <button
                    class="ark-link"
                    onClick={() => {
                        void load({ ...options, seed: randomSeed() });
                    }}
                >
                    重新随机场景
                </button>
                <b title="开局种子">{options.seed}</b>
            </div>
            <dialog
                class="ark-setup ark-loading"
                ref={dialog}
                aria-label="重新随机场景"
                onCancel={clear}
            >
                <div class="ark-setup-body">
                    <strong>正在加载随机场景…</strong>
                    <progress aria-label="场景加载" />
                </div>
                <footer>
                    <button class="ark-btn" onClick={clear}>
                        取消
                    </button>
                </footer>
            </dialog>
            {error && <span role="alert">{error}</span>}
            <p class="ark-guidance">
                {options.manual
                    ? "调试模式下，开战后手动部署和使用技能。"
                    : "开战时自动部署，技能就绪即发动。战斗中无法换人或主动撤退。"}
            </p>
        </aside>
    );
}

export function Setup({
    scenario,
    page,
    apply,
    cancel,
}: {
    scenario: SandboxScenario;
    page: SetupPage;
    apply: (scenario: SandboxScenario) => void;
    cancel: () => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const [tab, setTab] = useState(page);
    const [draft, setDraft] = useState(scenario.options);
    const { loading, error, clear, load } = useScenarioLoad(scenario, apply);
    useEffect(() => {
        dialog.current?.showModal();
    }, []);

    const { custom, seed, mapId } = draft;
    const templateId = custom?.templateId ?? draft.templateId ?? null;
    const groupId = custom?.groupId ?? draft.groupId ?? null;
    const validSeed = Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32;
    const previewSeed = validSeed ? seed : scenario.options.seed;
    const reference = useMemo(
        () =>
            previewScenario(
                {
                    seed: previewSeed,
                    mapId: mapId ?? null,
                    templateId,
                    groupId,
                },
                scenario.plan.squad,
            ),
        [previewSeed, mapId, templateId, groupId, scenario.plan.squad],
    );
    const { map, template, group, rows } = reference.plan;

    function change(patch: Partial<typeof draft>) {
        setDraft({ ...draft, ...patch });
        clear();
    }

    function close() {
        clear();
        cancel();
    }

    return (
        <dialog
            class="ark-setup"
            ref={dialog}
            aria-label="战斗配置"
            onCancel={close}
            onKeyDown={(event) => {
                if (event.key === "Escape") {
                    event.stopPropagation();
                }
            }}
        >
            <header>
                <strong>战斗配置</strong>
                {Object.entries(pages).map(([key, label]) => (
                    <button
                        class="ark-link"
                        aria-pressed={tab === key}
                        key={key}
                        onClick={() => {
                            setTab(key as SetupPage);
                        }}
                    >
                        {label}
                    </button>
                ))}
                <button class="ark-link" aria-label="关闭" onClick={close}>
                    ✕
                </button>
            </header>
            <div class="ark-setup-body">
                {tab === "scene" && (
                    <div class="ark-scene">
                        <section>
                            <label>
                                地图
                                <select
                                    value={mapId ?? ""}
                                    onChange={(e) => {
                                        change({ mapId: e.currentTarget.value || null });
                                    }}
                                >
                                    <option value="">随机 · 按地图权重</option>
                                    {sandboxData.maps.map((m) => (
                                        <option key={m.id} value={m.id}>
                                            {m.label}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label>
                                波次
                                <select
                                    value={templateId ?? ""}
                                    disabled={!!custom}
                                    onChange={(e) => {
                                        change({ templateId: e.currentTarget.value || null });
                                    }}
                                >
                                    <option value="">随机 · 等概率</option>
                                    {sandboxData.templates.map((t) => (
                                        <option
                                            key={t.id}
                                            value={t.id}
                                            disabled={!!groupId && !compatible(t, group)}
                                        >
                                            第 {t.round} 回合 · {t.id}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label>
                                敌群
                                <select
                                    value={groupId ?? ""}
                                    disabled={!!custom}
                                    onChange={(e) => {
                                        change({ groupId: e.currentTarget.value || null });
                                    }}
                                >
                                    <option value="">随机 · 按敌群权重</option>
                                    {sandboxData.groups.map((g) => (
                                        <option
                                            key={g.id}
                                            value={g.id}
                                            disabled={!!templateId && !compatible(template, g)}
                                        >
                                            {g.label} · {g.fly ? "飞行" : "地面"} ·{" "}
                                            {g.firstHalf ? "1–7" : "8–13"}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <p>
                                {custom
                                    ? "手编已锁定波次和敌群。请在出怪表恢复模板后修改。"
                                    : "敌群分为第 1–7、8–13 回合两批。跨批选择前，请将另一项设为随机。"}
                            </p>
                            <label>
                                种子
                                <input
                                    type="number"
                                    min={0}
                                    max={2 ** 32 - 1}
                                    value={Number.isNaN(seed) ? "" : seed}
                                    onInput={(e) => {
                                        change({ seed: e.currentTarget.valueAsNumber });
                                    }}
                                />
                            </label>
                            <button
                                class="ark-btn ark-btn-full"
                                onClick={() => {
                                    change({ seed: randomSeed() });
                                }}
                            >
                                重新随机
                            </button>
                        </section>
                        <section>
                            <div class="ark-section-title">
                                <strong>{map.label}</strong>
                                <span>第 {template.round} 回合</span>
                            </div>
                            {map.notes.map((note) => (
                                <small class="ark-note" key={note}>
                                    {note}
                                </small>
                            ))}
                            <p>
                                {custom ? "自定义出怪" : group.label} ·{" "}
                                {custom?.rows.length ?? rows.length} 组
                            </p>
                            <Composition rows={custom?.rows ?? rows} />
                            <label>
                                战斗方式
                                <select
                                    value={draft.manual ? "manual" : "auto"}
                                    onChange={(e) => {
                                        change({ manual: e.currentTarget.value === "manual" });
                                    }}
                                >
                                    <option value="auto">布阵 · 自动战斗</option>
                                    <option value="manual">调试 · 手动部署</option>
                                </select>
                            </label>
                            <small>{reference.plan.version}</small>
                        </section>
                    </div>
                )}
                {tab === "waves" && (
                    <WaveEditor
                        scenario={reference}
                        rows={custom?.rows ?? rows}
                        edited={!!custom}
                        update={(next) => {
                            change({
                                custom: { templateId: template.id, groupId: group.id, rows: next },
                            });
                        }}
                        restore={() => {
                            change({ custom: null });
                        }}
                    />
                )}
            </div>
            <footer>
                <span role="alert">
                    {validSeed ? error : "种子须为 0 到 4294967295 之间的整数"}
                </span>
                <button class="ark-btn" onClick={close}>
                    取消
                </button>
                <button
                    class="ark-btn ark-btn-primary"
                    disabled={!validSeed || loading}
                    onClick={() => void load(draft)}
                >
                    {loading ? "加载中…" : "应用并返回预览"}
                </button>
            </footer>
        </dialog>
    );
}
