import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { SandboxSurface } from "./board/surface.js";
import { Shop } from "./shop/Shop.js";
import { Roster } from "./Roster.js";
import { Artwork, ArtworkContext, base } from "./Artwork.js";
import type { OperatorEntry } from "./operators.js";
import {
    createSandboxScenario,
    randomSquad,
    randomSeed,
    type SandboxScenario,
} from "./scenario.js";
import { Briefing, Setup, type SetupPage } from "./Setup.js";
import { SandboxController } from "./controller.js";
import { formatTime, type DeckCardSummary, type UiSnapshot } from "./selectors.js";

function StartBattle({ controller }: { controller: SandboxController }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    const loading = controller.isPreloading();
    useEffect(() => {
        function key(event: KeyboardEvent) {
            if (
                event.code === "KeyC" &&
                !event.repeat &&
                !event.metaKey &&
                !event.ctrlKey &&
                !event.altKey &&
                !document.querySelector("dialog[open]") &&
                !button.current?.closest("[inert]")
            ) {
                button.current?.click();
            }
        }
        window.addEventListener("keydown", key);
        return () => {
            window.removeEventListener("keydown", key);
        };
    }, []);

    useEffect(() => {
        if (!loading && dialog.current?.open) {
            dialog.current.close();
            controller.togglePause();
        }
    }, [controller, loading]);

    return (
        <>
            <button
                ref={button}
                class="prep-ready"
                aria-keyshortcuts="C"
                onClick={() => {
                    if (loading) {
                        dialog.current?.showModal();
                    } else {
                        controller.togglePause();
                    }
                }}
            >
                <Artwork kind="theme" id="ready_icon" />
                准备就绪<kbd>C</kbd>
            </button>
            <dialog class="ark-setup ark-loading" ref={dialog} aria-labelledby="loading-title">
                <div class="ark-setup-body">
                    <strong id="loading-title">正在加载本局模型和特效</strong>
                    <progress aria-label="战斗资源预加载" />
                    <small>加载完成后自动开战。跳过等待可能会错过首轮特效。</small>
                </div>
                <footer>
                    <button class="ark-btn" onClick={() => dialog.current?.close()}>
                        返回布阵
                    </button>
                    <button
                        class="ark-btn ark-btn-primary"
                        onClick={() => {
                            dialog.current?.close();
                            controller.togglePause();
                        }}
                    >
                        跳过等待 ▶
                    </button>
                </footer>
            </dialog>
        </>
    );
}

export function App({ initial }: { initial: SandboxScenario }) {
    const [rosterOpen, setRosterOpen] = useState(false);
    const [briefing, setBriefing] = useState(false);
    const [busy, setBusy] = useState(false);
    const [shopReset, setShopReset] = useState(0);
    const [setup, setSetup] = useState<{ page: SetupPage; resume: boolean } | null>(null);
    const stageHostRef = useRef<HTMLDivElement | null>(null);
    const [ui, setUi] = useState<UiSnapshot | null>(null);
    const artwork = useContext(ArtworkContext);
    const controller = useMemo(() => new SandboxController(initial, setUi), [initial]);
    const surface = useMemo(
        () =>
            new SandboxSurface(initial.plan, (group, key) => {
                const path = artwork.scenes?.[group]?.[key];
                return path && base + path;
            }),
        [initial, artwork],
    );
    const scenario = controller.currentScenario();
    const view = ui ?? controller.readUiSnapshot();
    const started = controller.hasStarted();
    const preview = !started;
    const manual = scenario.options.manual ?? false;
    const { squad, round, map, rows } = scenario.plan;
    const listed =
        preview && manual
            ? squad.flatMap((entry) => view.deck.filter((card) => card.unitDefId === entry.id))
            : view.deck;

    useLayoutEffect(() => {
        surface.configure(scenario.plan, preview && !manual);
    }, [surface, scenario.plan, preview, manual]);

    useLayoutEffect(() => {
        const host = stageHostRef.current!;
        return controller.mount(host, { surface });
    }, [controller, surface]);

    function closeBriefing() {
        setBriefing(false);
        controller.previewRoute([]);
    }

    function openSetup(page: SetupPage) {
        closeBriefing();
        setSetup({ page, resume: !view.paused });
        controller.pauseForSetup();
    }

    function replace(next: SandboxScenario) {
        if (controller.currentScenario() !== scenario || controller.hasStarted() !== started) {
            return;
        }
        controller.reset(next);
        setBriefing(false);
        setSetup(null);
    }

    async function reset() {
        setBusy(true);
        try {
            replace(await createSandboxScenario({ ...scenario.options, squad: [] }));
            setShopReset((value) => value + 1);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div
            class={`ark-shell${preview ? " is-preview" : ""}${manual ? " is-manual" : ""}`}
            inert={busy}
        >
            <div class="ark-stage-host" ref={stageHostRef} />
            {preview ? (
                <>
                    <header class="prep-hud">
                        <div class="prep-scenario">
                            <button
                                class="prep-config"
                                aria-label="战斗配置"
                                title="战斗配置"
                                onClick={() => {
                                    openSetup("scene");
                                }}
                            >
                                <svg
                                    viewBox="0 0 32 32"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="2.6"
                                >
                                    <path d="M21 10V5H4v22h17v-5M29 16H12m6-6-6 6 6 6" />
                                </svg>
                            </button>
                            <div>
                                <strong>
                                    <Artwork kind="theme" id="icon_sword_red" />
                                    {manual
                                        ? "手动调试"
                                        : scenario.plan.bossEnemyId
                                          ? "首领作战"
                                          : "终极模拟"}
                                </strong>
                                <button
                                    onClick={() => {
                                        openSetup("scene");
                                    }}
                                >
                                    {map.label} <span>⌄</span>
                                </button>
                            </div>
                        </div>
                        <div class="prep-round">
                            <span>
                                回合 <b>{round}</b>
                            </span>
                            <strong>
                                <Artwork kind="theme" id="icon_rest" />
                                {manual ? "作战准备" : "休息一下"}
                            </strong>
                            <span title="防线耐久">
                                <Artwork kind="theme" id="icon_hp" />
                                {view.lpBalance}
                            </span>
                        </div>
                        <StartBattle controller={controller} />
                    </header>
                    <nav class="prep-tools" aria-label="沙盒工具">
                        <button
                            onClick={() => {
                                controller.pauseForSetup();
                                setRosterOpen(true);
                            }}
                        >
                            <svg viewBox="0 0 24 24">
                                <circle cx="10" cy="7" r="4" />
                                <path d="M2 21v-2a7 6 0 0 1 14 0v2m0-11h7m-3.5-3.5v7" />
                            </svg>
                            自由编队
                        </button>
                        {!manual && (
                            <>
                                <button
                                    disabled={!squad.length}
                                    onClick={() => {
                                        controller.autoArrange();
                                    }}
                                >
                                    <svg viewBox="0 0 24 24">
                                        <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zm11 3h8m-4-4v8" />
                                    </svg>
                                    自动布阵
                                </button>
                                <button
                                    onClick={() => {
                                        if (confirm("清空编队和装备，重置商店与资金？")) {
                                            void reset();
                                        }
                                    }}
                                >
                                    <svg viewBox="0 0 24 24">
                                        <path d="M4 10a8.5 8.5 0 1 1 1.4 8M4 3v7h7" />
                                    </svg>
                                    重置
                                </button>
                            </>
                        )}
                    </nav>
                    <button
                        class="prep-scout"
                        aria-expanded={briefing}
                        aria-label="敌情预览"
                        onClick={() => {
                            if (briefing) {
                                closeBriefing();
                            } else {
                                setBriefing(true);
                            }
                        }}
                    >
                        <span>{briefing ? "收起" : "查看"}</span>
                        {rows[0] && <Artwork kind="enemy" id={rows[0].enemyId} />}
                        <strong>{scenario.plan.entries.length}</strong>
                    </button>
                    {briefing && (
                        <Briefing
                            key={scenario.options.seed}
                            scenario={scenario}
                            controller={controller}
                            open={openSetup}
                            replace={replace}
                        />
                    )}
                </>
            ) : (
                <>
                    <header class="ark-topbar">
                        <div class="ark-metrics">
                            <b title={`Tick ${view.tick}`}>{formatTime(view.tick)}</b>
                            <span>
                                防线 {view.lpBalance}
                                {view.lpTemporary ? ` +${view.lpTemporary}` : ""}
                            </span>
                            <span class="ark-progress" title={`击杀 ${view.killed}`}>
                                完成 {view.finished} / {view.total}
                                {view.bossHpRatio !== null && (
                                    <progress
                                        aria-label="首领生命"
                                        max={1}
                                        value={view.bossHpRatio}
                                    />
                                )}
                            </span>
                            {manual && (
                                <span>
                                    部署位 {view.slotsRemaining} 费用 {Math.floor(view.dp)}
                                </span>
                            )}
                        </div>
                        <div class="ark-controls">
                            <button
                                class="ark-btn"
                                onClick={() => {
                                    controller.reset();
                                }}
                            >
                                {manual ? "重开本局" : "重新布阵"}
                            </button>
                            <button
                                class="ark-btn"
                                onClick={() => {
                                    openSetup("scene");
                                }}
                            >
                                配置
                            </button>
                            <button
                                class="ark-btn"
                                onClick={() => {
                                    controller.stepOnce();
                                }}
                            >
                                +1 Tick
                            </button>
                            <div class="ark-speeds">
                                {([0.5, 1, 2] as const).map((speed) => (
                                    <button
                                        key={speed}
                                        class={
                                            view.speed === speed
                                                ? "ark-btn ark-btn-active"
                                                : "ark-btn"
                                        }
                                        onClick={() => {
                                            controller.setSpeed(speed);
                                        }}
                                    >
                                        {speed}×
                                    </button>
                                ))}
                            </div>
                            <button
                                class="ark-btn ark-btn-primary"
                                onClick={() => {
                                    controller.togglePause();
                                }}
                            >
                                {view.paused ? "继续" : "暂停"}
                            </button>
                        </div>
                    </header>
                    <div class="ark-timeline">
                        <span class="ark-timeline-label">时间轴回放</span>
                        <input
                            class="ark-timeline-slider"
                            type="range"
                            aria-label="回放进度"
                            min={0}
                            max={Math.max(0, view.historyLength - 1)}
                            value={view.cursorIndex}
                            onInput={(event) => {
                                controller.seek(Number(event.currentTarget.value));
                            }}
                        />
                        <span class="ark-timeline-meta">
                            {view.cursorIndex} / {view.historyLength - 1}
                        </span>
                    </div>
                </>
            )}
            <Shop
                key={`${scenario.options.seed}:${shopReset}`}
                controller={controller}
                view={view}
                busy={busy}
                setBusy={setBusy}
            />
            {rosterOpen && (
                <Roster
                    squad={squad.map((entry) => entry.selection)}
                    random={() => randomSquad(randomSeed())}
                    cancel={() => {
                        setRosterOpen(false);
                    }}
                    apply={async (selections) => {
                        replace(
                            await createSandboxScenario({ ...scenario.options, squad: selections }),
                        );
                        setRosterOpen(false);
                    }}
                />
            )}
            {controller.message() && (
                <div class="ark-banner" role="alert">
                    {controller.message()}
                </div>
            )}
            {setup && (
                <Setup
                    scenario={scenario}
                    page={setup.page}
                    apply={replace}
                    cancel={() => {
                        if (setup.resume) {
                            controller.togglePause();
                        }
                        setSetup(null);
                    }}
                />
            )}

            {view.pendingPickerLabel !== null && (
                <div class="ark-banner">
                    为 <strong>{view.pendingPickerLabel}</strong>{" "}
                    选择朝向，点击箭头或向箭头方向滑动松手，划回中心／点击空白／Esc 取消
                </div>
            )}

            {!preview && view.selectedUnit !== null && (
                <aside class="ark-inspector">
                    <div class="ark-inspector-head">
                        <div>
                            <div class="ark-inspector-name">{view.selectedUnit.label}</div>
                            <div class="ark-inspector-id">
                                {view.selectedUnit.unit.definition.id}
                            </div>
                        </div>
                        <button
                            class="ark-btn ark-btn-ghost"
                            onClick={() => {
                                controller.clearSelection();
                            }}
                        >
                            ✕
                        </button>
                    </div>

                    <div class="ark-stat-grid">
                        {view.selectedUnit.hp !== null && (
                            <div class="ark-stat">
                                <span>HP</span>
                                <strong>
                                    {Math.ceil(view.selectedUnit.hp)} /{" "}
                                    {Math.round(view.selectedUnit.maxHp ?? 0)}
                                </strong>
                            </div>
                        )}
                        {view.selectedUnit.atk !== null && (
                            <div class="ark-stat">
                                <span>ATK</span>
                                <strong>{Math.round(view.selectedUnit.atk)}</strong>
                            </div>
                        )}
                        {view.selectedUnit.def !== null && (
                            <div class="ark-stat">
                                <span>DEF / RES</span>
                                <strong>
                                    {Math.round(view.selectedUnit.def)} /{" "}
                                    {Math.round(view.selectedUnit.res ?? 0)}
                                </strong>
                            </div>
                        )}
                        {view.selectedUnit.blockCapacity !== null && (
                            <div class="ark-stat">
                                <span>阻挡</span>
                                <strong>
                                    {view.selectedUnit.blockCurrent} /{" "}
                                    {view.selectedUnit.blockCapacity}
                                </strong>
                            </div>
                        )}
                        {view.selectedUnit.tile !== null && (
                            <div class="ark-stat">
                                <span>占格 / 朝向</span>
                                <strong>
                                    [{view.selectedUnit.tile[0]}, {view.selectedUnit.tile[1]}] ·{" "}
                                    {view.selectedUnit.deployDirection ?? "-"}
                                </strong>
                            </div>
                        )}
                        {view.selectedUnit.horizontalFacing !== null && (
                            <div class="ark-stat">
                                <span>面向 (Facing)</span>
                                <strong>{view.selectedUnit.horizontalFacing}</strong>
                            </div>
                        )}
                    </div>

                    {view.selectedUnit.skill !== null && (
                        <div class="ark-skill-box">
                            <div class="ark-skill-meta">
                                <span>
                                    技能 ({view.selectedUnit.skill.trigger ?? "NONE"})
                                    {view.selectedUnit.skill.startup ? " · 开场中" : ""}
                                </span>
                                {view.selectedUnit.skill.sp?.cost != null &&
                                    view.selectedUnit.skill.sp.cost <
                                        view.selectedUnit.skill.sp.max && (
                                        <span>每段 {view.selectedUnit.skill.sp.cost} SP</span>
                                    )}
                                <strong>
                                    {view.selectedUnit.skill.active
                                        ? "激活中"
                                        : view.selectedUnit.skill.sp !== null
                                          ? `SP ${Math.floor(view.selectedUnit.skill.sp.current)} / ${view.selectedUnit.skill.sp.max}`
                                          : "未激活"}
                                </strong>
                            </div>
                            {manual && (
                                <div class="ark-inspector-actions">
                                    {view.selectedUnit.skill.trigger === "MANUAL" &&
                                        !view.selectedUnit.skill.active && (
                                            <button
                                                class="ark-btn ark-btn-primary"
                                                disabled={!view.selectedUnit.skill.canActivate}
                                                onClick={() => {
                                                    controller.operateSelectedSkill("ACTIVATE");
                                                }}
                                            >
                                                发送发动技能命令
                                            </button>
                                        )}
                                    {view.selectedUnit.skill.active &&
                                        view.selectedUnit.skill.hasStop && (
                                            <button
                                                class="ark-btn"
                                                onClick={() => {
                                                    controller.operateSelectedSkill("STOP");
                                                }}
                                            >
                                                手动关闭技能
                                            </button>
                                        )}
                                    {view.selectedUnit.skill.active &&
                                        view.selectedUnit.skill.hasRetrigger && (
                                            <button
                                                class="ark-btn"
                                                onClick={() => {
                                                    controller.operateSelectedSkill("RETRIGGER");
                                                }}
                                            >
                                                重触发技能
                                            </button>
                                        )}
                                </div>
                            )}
                        </div>
                    )}

                    {manual && view.selectedUnit.canRetreatNow && (
                        <button
                            class="ark-btn ark-btn-danger ark-btn-full"
                            onClick={() => {
                                controller.retreatSelected();
                            }}
                        >
                            撤退单位
                        </button>
                    )}
                </aside>
            )}

            {manual && (
                <footer class="ark-bottombar">
                    {preview && <div class="ark-hint">开战后拖动手牌部署</div>}
                    <div class="ark-deck">
                        {listed.map((card) => (
                            <HandCard
                                key={card.ref}
                                card={card}
                                entry={squad.find((item) => item.id === card.unitDefId)}
                                active={view.draggingCardRef === card.ref}
                                controller={controller}
                            />
                        ))}
                    </div>
                </footer>
            )}
        </div>
    );
}

export function HandCard({
    card,
    entry,
    active,
    controller,
}: {
    card: DeckCardSummary;
    entry: OperatorEntry | undefined;
    active: boolean;
    controller: SandboxController;
}) {
    return (
        <div
            class={`ark-card${active ? " ark-card-dragging" : ""}`}
            title={card.label}
            onPointerDown={(event) => {
                if (event.button === 0) {
                    event.preventDefault();
                    controller.beginCardDrag(card, event.clientX, event.clientY, event.pointerId);
                }
            }}
        >
            {entry && <Artwork kind="portrait" id={card.unitDefId} elite={entry.selection.elite} />}
            <div class="ark-card-number">{card.cost} 费</div>
            <div class="ark-card-name">
                <strong>{card.label}</strong>
                {card.stock !== 1 && <span>×{card.stock}</span>}
                {entry && <span>S{entry.selection.skillIndex + 1}</span>}
            </div>
            {(!card.ready || !card.affordable || !card.stockSufficient) && (
                <div class="ark-card-cost">
                    {!card.ready
                        ? `${card.cooldownSeconds.toFixed(1)}s`
                        : !card.stockSufficient
                          ? "库存不足"
                          : "费用不足"}
                </div>
            )}
        </div>
    );
}
