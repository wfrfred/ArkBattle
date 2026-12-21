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
const bossRounds = [...new Set(sandboxData.bosses.map((stage) => stage.round))];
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
    const { map, rows, routes } = plan;
    const isBoss = options.bossId != null;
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
    const counted = plan.entries.filter((entry) => entry.statistics !== null).length;

    const previews = new Map<string, number>();
    for (const index of used) {
        const label = routeLabel(routes[index]!, index);
        if (!previews.has(label)) {
            previews.set(label, index);
        }
    }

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
                <span>第 {plan.round} 回合</span>
            </div>
            <h2>{plan.label}</h2>
            <p>
                {new Set(used.map((index) => routes[index]!.plan.startPosition.join())).size} 个入口
                · {rows.length} 组 · {plan.entries.length} 名敌人
                {counted < plan.entries.length && `（${counted} 名计入进度）`}
            </p>
            {map.notes.map((note) => (
                <small class="ark-note" key={note}>
                    {note}
                </small>
            ))}
            {options.allyId && <p>友方支援 · {scenario.resolveLabel(options.allyId)}</p>}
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
                {Array.from(previews, ([label, index]) => (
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
                        {label}
                    </button>
                ))}
            </div>
            <button
                class="ark-btn ark-btn-full"
                onClick={() => {
                    open(isBoss ? "scene" : "waves");
                }}
            >
                {isBoss ? "切换场景" : "查看时间表 · 编辑出怪"}
            </button>
            <div class="ark-seed">
                {isBoss ? (
                    <span>开局种子</span>
                ) : (
                    <button
                        class="ark-link"
                        onClick={() => {
                            void load({ ...options, seed: randomSeed() });
                        }}
                    >
                        重新随机场景
                    </button>
                )}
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
    const [tab, setTab] = useState<SetupPage>(page);
    const [draft, setDraft] = useState(scenario.options);
    const { loading, error, clear, load } = useScenarioLoad(scenario, apply);
    useEffect(() => {
        dialog.current?.showModal();
    }, []);

    const { custom, seed, mapId } = draft;
    const boss = sandboxData.bosses.find((stage) => stage.id === draft.bossId);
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
    const { map, template, group, rows } = reference;

    const notes = boss ? [...map.notes, ...boss.notes] : map.notes;
    const composition = boss?.rows ?? custom?.rows ?? rows;

    function change(patch: Partial<typeof draft>) {
        setDraft({ ...draft, ...patch });
        clear();
    }

    function selectRound(value: string) {
        const stage = sandboxData.bosses.find((candidate) => `boss-${candidate.round}` === value);
        if (stage || custom) {
            change({ bossId: stage?.id ?? null });
        } else {
            change({ bossId: null, templateId: value || null });
        }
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
                        disabled={key === "waves" && !!boss}
                        key={key}
                        onClick={() => {
                            if (tab !== key) {
                                clear();
                                setTab(key as SetupPage);
                            }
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
                                回合
                                <select
                                    value={boss ? `boss-${boss.round}` : (templateId ?? "")}
                                    onChange={(e) => {
                                        selectRound(e.currentTarget.value);
                                    }}
                                >
                                    {custom ? (
                                        <option value={custom.templateId}>
                                            第 {template.round} 回合 · 手编
                                        </option>
                                    ) : (
                                        <>
                                            <option value="">随机 · 第 1–13 回合</option>
                                            {sandboxData.templates.map((t) => (
                                                <option
                                                    key={t.id}
                                                    value={t.id}
                                                    disabled={!!groupId && !compatible(t, group)}
                                                >
                                                    第 {t.round} 回合
                                                </option>
                                            ))}
                                        </>
                                    )}
                                    {bossRounds.map((round) => (
                                        <option key={round} value={`boss-${round}`}>
                                            第 {round} 回合 · 双人首领战
                                        </option>
                                    ))}
                                </select>
                            </label>
                            {boss ? (
                                <>
                                    <label>
                                        首领
                                        <select
                                            value={boss.id}
                                            onChange={(e) => {
                                                change({ bossId: e.currentTarget.value });
                                            }}
                                        >
                                            {sandboxData.bosses
                                                .filter((stage) => stage.round === boss.round)
                                                .map((stage) => (
                                                    <option key={stage.id} value={stage.id}>
                                                        {stage.label}
                                                    </option>
                                                ))}
                                        </select>
                                    </label>
                                    <p>
                                        同一张地图展开为双人战区，自动布阵只使用左侧。首领回合使用固定出怪表。
                                    </p>
                                    <p>终极模拟 · 首领生命 {boss.maxHp.toLocaleString("zh-CN")}</p>
                                </>
                            ) : (
                                <>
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
                                                    disabled={
                                                        !!templateId && !compatible(template, g)
                                                    }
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
                                </>
                            )}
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
                                <span>第 {boss?.round ?? template.round} 回合</span>
                            </div>
                            {notes.map((note) => (
                                <small class="ark-note" key={note}>
                                    {note}
                                </small>
                            ))}
                            <p>
                                {boss ? "固定敌群" : custom ? "自定义出怪" : group.label} ·{" "}
                                {composition.length} 组
                            </p>
                            <Composition rows={composition} />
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
                            <label>
                                友方支援
                                <select
                                    value={draft.allyId ?? ""}
                                    onChange={(e) => {
                                        change({ allyId: e.currentTarget.value || null });
                                    }}
                                >
                                    <option value="">无</option>
                                    {sandboxData.allies.map((ally) => (
                                        <option key={ally.id} value={ally.id}>
                                            {ally.label}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            {draft.allyId && (
                                <p>开局在我方场地生成一个支援单位，不附加盟约或奖励。</p>
                            )}
                            <small>{sandboxData.version}</small>
                        </section>
                    </div>
                )}
                {tab === "waves" && (
                    <WaveEditor
                        plan={reference}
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
