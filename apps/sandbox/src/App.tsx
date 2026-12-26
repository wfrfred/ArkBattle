import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { Roster } from "./Roster.js";
import { Artwork } from "./Artwork.js";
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
    const loading = controller.isPreloading();

    useEffect(() => {
        if (!loading && dialog.current?.open) {
            dialog.current.close();
            controller.togglePause();
        }
    }, [controller, loading]);

    return (
        <>
            <button
                class="ark-btn ark-btn-primary"
                onClick={() => {
                    if (loading) {
                        dialog.current?.showModal();
                    } else {
                        controller.togglePause();
                    }
                }}
            >
                开始战斗 ▶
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
    const [shop, setShop] = useState<typeof import("./shop/Shop.js")>();
    const [shopOpen, setShopOpen] = useState(false);
    const shopLoader = useRef<HTMLDialogElement>(null);
    const [shopError, setShopError] = useState("");
    const [setup, setSetup] = useState<{ page: SetupPage; resume: boolean } | null>(null);
    const stageHostRef = useRef<HTMLDivElement | null>(null);
    const [ui, setUi] = useState<UiSnapshot | null>(null);

    const controller = useMemo(() => new SandboxController(initial, setUi), [initial]);
    const scenario = controller.currentScenario();

    useLayoutEffect(() => {
        const host = stageHostRef.current;
        if (host === null) {
            return;
        }

        return controller.mount(host);
    }, [controller]);

    const view = ui ?? controller.readUiSnapshot();

    const started = controller.hasStarted();
    const preview = !started;
    const manual = scenario.options.manual ?? false;
    const formation = controller.placements();
    const squad = scenario.plan.squad;
    const listed =
        preview && manual
            ? squad.flatMap((entry) => {
                  const card = view.deck.find((item) => item.unitDefId === entry.id);
                  return card ? [card] : [];
              })
            : view.deck;

    function openSetup(page: SetupPage) {
        setSetup({ page, resume: !view.paused });
        controller.pauseForSetup();
    }

    async function openShop() {
        controller.pauseForSetup();
        if (!shop) {
            const loader = shopLoader.current!;
            setShopError("");
            loader.showModal();
            try {
                const panel = await import("./shop/Shop.js");
                if (!loader.open) {
                    return;
                }
                loader.close();
                setShop(panel);
            } catch (error) {
                setShopError(error instanceof Error ? error.message : String(error));
                return;
            }
        }
        setShopOpen(true);
    }

    function replace(next: SandboxScenario, layout: "KEEP" | "AUTO" = "KEEP") {
        if (controller.currentScenario() !== scenario || controller.hasStarted() !== started) {
            return;
        }
        controller.reset(next, layout);
        if (next.options.seed !== scenario.options.seed) {
            setShop(undefined);
        }
        setSetup(null);
    }

    return (
        <div class={`ark-shell${preview ? " is-preview" : ""}${manual ? " is-manual" : ""}`}>
            <div class="ark-stage-host" ref={stageHostRef} />

            <header class="ark-topbar">
                <div class="ark-brand">
                    <strong>ArkBattle</strong>
                    <span>{scenario.subtitle}</span>
                    <span class="ark-mode">
                        {preview && controller.isPreloading()
                            ? "资源加载中…"
                            : manual
                              ? "手动调试"
                              : preview
                                ? "战前布阵"
                                : "自动战斗"}
                    </span>
                </div>
                {preview ? (
                    <div class="ark-controls">
                        <button
                            class="ark-btn"
                            onClick={() => {
                                openSetup("scene");
                            }}
                        >
                            战斗配置
                        </button>
                        {!manual && (
                            <>
                                <button
                                    class="ark-btn ark-shop-open"
                                    onClick={() => {
                                        void openShop();
                                    }}
                                >
                                    <Artwork kind="shop" id="shopPanel/icon" />
                                    调度中心
                                </button>
                                <span class="ark-placed">
                                    部署位 {view.slotsUsed} / {view.slotsLimit ?? "∞"}
                                </span>
                                <button
                                    class="ark-btn"
                                    onClick={() => {
                                        controller.autoArrange();
                                    }}
                                >
                                    自动布阵
                                </button>
                            </>
                        )}
                        <StartBattle controller={controller} />
                    </div>
                ) : (
                    <>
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
                    </>
                )}
            </header>

            {preview ? (
                <Briefing
                    key={scenario.options.seed}
                    scenario={scenario}
                    controller={controller}
                    open={openSetup}
                    replace={replace}
                />
            ) : (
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
            )}

            {shop ? (
                <shop.Shop
                    seed={scenario.options.seed}
                    started={started}
                    open={shopOpen}
                    close={() => {
                        setShopOpen(false);
                    }}
                    apply={async (selections) => {
                        const next = await createSandboxScenario({
                            ...scenario.options,
                            squad: selections,
                        });
                        replace(next, "AUTO");
                        setShopOpen(false);
                    }}
                />
            ) : (
                <dialog class="ark-setup ark-loading" ref={shopLoader} aria-label="加载调度中心">
                    <div class="ark-setup-body">{shopError || "正在加载调度中心…"}</div>
                    <footer>
                        <button
                            class="ark-btn"
                            onClick={() => {
                                shopLoader.current?.close();
                            }}
                        >
                            返回布阵
                        </button>
                    </footer>
                </dialog>
            )}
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

            {(preview || manual) && (
                <footer class="ark-bottombar">
                    {preview && (
                        <div class="ark-hint">
                            <strong>编队 {squad.length} 人</strong>
                            <button
                                class="ark-link"
                                onClick={() => {
                                    controller.pauseForSetup();
                                    setRosterOpen(true);
                                }}
                            >
                                选人和配置 ›
                            </button>
                            <span>
                                {manual
                                    ? "开战后拖动手牌部署"
                                    : "拖动上阵或放置装置 · 点选转向 · 拖回编队移除"}
                            </span>
                        </div>
                    )}
                    <div class="ark-deck">
                        {listed.map((card) => (
                            <HandCard
                                key={card.ref}
                                card={card}
                                entry={squad.find((item) => item.id === card.unitDefId)}
                                order={formation.findIndex((item) => item.cardRef === card.ref) + 1}
                                manual={manual}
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
    order,
    manual,
    active,
    controller,
}: {
    card: DeckCardSummary;
    entry: OperatorEntry | undefined;
    order: number;
    manual: boolean;
    active: boolean;
    controller: SandboxController;
}) {
    return (
        <div
            class={`ark-card${active ? " ark-card-dragging" : ""}${order && entry ? " is-placed" : ""}`}
            title={card.label}
            onPointerDown={(event) => {
                if (event.button !== 0) {
                    return;
                }
                event.preventDefault();
                controller.beginCardDrag(card, event.clientX, event.clientY, event.pointerId);
            }}
        >
            {entry && <Artwork kind="portrait" id={card.unitDefId} elite={entry.selection.elite} />}
            <div class="ark-card-number">
                {manual
                    ? `${card.cost} 费`
                    : !entry
                      ? `可放 ×${card.stock}`
                      : order
                        ? String(order).padStart(2, "0")
                        : "候补"}
            </div>
            {entry && order > 0 && (
                <button
                    aria-label={`取消上阵 ${card.label}`}
                    class="ark-bench"
                    onPointerDown={(event) => {
                        event.stopPropagation();
                    }}
                    onClick={() => {
                        controller.bench(card.unitDefId);
                    }}
                >
                    ×
                </button>
            )}
            <div class="ark-card-name">
                <strong>{card.label}</strong>
                {manual && card.stock !== 1 && <span>×{card.stock}</span>}
                {entry && <span>S{entry.selection.skillIndex + 1}</span>}
            </div>
            {manual && (!card.ready || !card.affordable || !card.stockSufficient) && (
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
