import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { sandboxData } from "virtual:sandbox-data";
import { createOperatorPool } from "./operators.js";
import type { SandboxController } from "./controller.js";
import {
    createSandboxScenario,
    MAX_SQUAD_SIZE,
    randomSeed,
    type SandboxScenario,
} from "./scenario.js";
import { compatible, enemies, routeLabel, routeTiles, type WaveRow } from "./waves.js";
import { WaveEditor } from "./WaveEditor.js";

const pages = { scene: "场景", squad: "编队", waves: "出怪表" };
export type SetupPage = keyof typeof pages;

function Composition({ rows }: { rows: readonly WaveRow[] }) {
    const counts = new Map<string, number>();
    for (const row of rows) {
        counts.set(row.enemyId, (counts.get(row.enemyId) ?? 0) + row.count);
    }
    return (
        <ul class="ark-composition">
            {Array.from(counts, ([id, count]) => (
                <li key={id} title={id}>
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
    const used = Array.from(new Set(rows.map((row) => row.routeIndex)));
    const choices = [
        ["地图", "mapId", map.id, map.label],
        ["波次", "templateId", template.id, `第 ${template.round} 回合 · ${template.id}`],
        ["敌群", "groupId", group.id, group.label],
    ] as const;

    function showRoute(index: number | null) {
        setHighlight(index);
        controller.previewRoute(
            index === null ? [] : routeTiles(controller.currentState(), routes[index]!),
        );
    }

    return (
        <aside class="ark-briefing">
            <div class="ark-section-title">
                <strong>战前预览</strong>
                <span>{options.custom ? "自定义" : "参考波次"}</span>
            </div>
            {choices.map(([label, key, id, value]) => {
                const locked = options.custom && key !== "mapId";
                const fixed = options[key] != null;
                return (
                    <div class="ark-choice" key={key}>
                        <span>{label}</span>
                        <b>{value}</b>
                        <button
                            class="ark-link"
                            disabled={!!locked}
                            aria-label={label + (locked ? "已锁定" : fixed ? "解除固定" : "固定")}
                            onClick={() => {
                                replace(
                                    createSandboxScenario({ ...options, [key]: fixed ? null : id }),
                                );
                            }}
                        >
                            {locked ? "手编" : fixed ? "解除" : "固定"}
                        </button>
                    </div>
                );
            })}
            {map.notes.map((note) => (
                <small class="ark-note" key={note}>
                    {note}
                </small>
            ))}
            <div class="ark-section-title">
                <strong>出怪预告</strong>
                <span>
                    {rows.length} 组 · {plan.entries.length} 名
                </span>
            </div>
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
                开局种子 <b>{options.seed}</b>
            </div>
        </aside>
    );
}

function Squad({
    scenario,
    pinned,
    update,
}: {
    scenario: SandboxScenario;
    pinned: readonly string[];
    update: (ids: string[]) => void;
}) {
    const pool = useMemo(createOperatorPool, []);
    return (
        <section>
            <div class="ark-section-title">
                <strong>
                    固定干员 · {pinned.length} / {MAX_SQUAD_SIZE}
                </strong>
                <button
                    class="ark-link"
                    onClick={() => {
                        update([]);
                    }}
                >
                    全部解除
                </button>
            </div>
            <p>点击干员固定或解除，剩余位置将随机补齐。蓝色标记表示本局出战。</p>
            <div class="ark-roster">
                {pool.operators.map(({ id, label }) => {
                    const fixed = pinned.includes(id);
                    const active = scenario.plan.squad.some((operator) => operator.id === id);
                    return (
                        <button
                            key={id}
                            class={active ? "ark-btn is-selected" : "ark-btn"}
                            aria-pressed={fixed}
                            disabled={!fixed && pinned.length >= MAX_SQUAD_SIZE}
                            onClick={() => {
                                update(fixed ? pinned.filter((x) => x !== id) : [...pinned, id]);
                            }}
                        >
                            {label}
                            <span>{fixed ? "已固定" : active ? "出战" : "候补"}</span>
                        </button>
                    );
                })}
            </div>
        </section>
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
    const [error, setError] = useState("");
    useEffect(() => {
        dialog.current?.showModal();
    }, []);

    const { custom, seed, mapId, pinnedIds } = draft;
    const templateId = custom?.templateId ?? draft.templateId ?? null;
    const groupId = custom?.groupId ?? draft.groupId ?? null;
    const validSeed = Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32;
    const previewSeed = validSeed ? seed : scenario.options.seed;
    const reference = useMemo(
        () =>
            createSandboxScenario({
                seed: previewSeed,
                mapId: mapId ?? null,
                templateId,
                groupId,
                pinnedIds: pinnedIds ?? [],
            }),
        [previewSeed, mapId, templateId, groupId, pinnedIds],
    );
    const { map, template, group, rows } = reference.plan;

    function change(patch: Partial<typeof draft>) {
        setDraft({ ...draft, ...patch });
        setError("");
    }

    function confirm() {
        try {
            apply(createSandboxScenario(draft));
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : String(cause));
        }
    }

    return (
        <dialog
            class="ark-setup"
            ref={dialog}
            aria-label="战斗配置"
            onCancel={cancel}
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
                <button class="ark-link" aria-label="关闭" onClick={cancel}>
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
                            <p>{reference.plan.squad.map((member) => member.label).join("、")}</p>
                            <small>{reference.plan.version}</small>
                        </section>
                    </div>
                )}
                {tab === "squad" && (
                    <Squad
                        scenario={reference}
                        pinned={pinnedIds ?? []}
                        update={(ids) => {
                            change({ pinnedIds: ids });
                        }}
                    />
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
                <button class="ark-btn" onClick={cancel}>
                    取消
                </button>
                <button class="ark-btn ark-btn-primary" disabled={!validSeed} onClick={confirm}>
                    应用并返回预览
                </button>
            </footer>
        </dialog>
    );
}
