import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { createSandboxScenario, randomSeed, type SandboxScenario } from "./scenario.js";
import { Briefing, Setup, type SetupPage } from "./Setup.js";
import { SandboxController } from "./controller.js";
import { formatTime, type DeckCardSummary, type UiSnapshot } from "./selectors.js";

export function App() {
    const [setup, setSetup] = useState<{ page: SetupPage; resume: boolean } | null>(null);
    const stageHostRef = useRef<HTMLDivElement | null>(null);
    const [ui, setUi] = useState<UiSnapshot | null>(null);

    const controller = useMemo(() => new SandboxController(createSandboxScenario(), setUi), []);
    const scenario = controller.currentScenario();

    useEffect(() => {
        setUi(controller.readUiSnapshot());
        const host = stageHostRef.current;
        if (host === null) {
            return;
        }

        return controller.mount(host);
    }, [controller]);

    const view = ui ?? controller.readUiSnapshot();

    const preview = !controller.hasStarted();

    function openSetup(page: SetupPage) {
        setSetup({ page, resume: !view.paused });
        controller.pauseForSetup();
    }

    function replace(next: SandboxScenario) {
        controller.reset(next);
        setSetup(null);
    }

    return (
        <div class={preview ? "ark-shell is-preview" : "ark-shell"}>
            <div class="ark-stage-host" ref={stageHostRef} />

            <header class="ark-topbar">
                <div class="ark-brand">
                    <div class="ark-brand-title">{scenario.title}</div>
                    <div class="ark-brand-sub">
                        {scenario.subtitle} · 第 {scenario.plan.template.round} 回合
                    </div>
                </div>

                <div class="ark-metrics">
                    <div class="ark-metric">
                        <span class="ark-metric-label">时间 / Tick</span>
                        <span class="ark-metric-value">
                            {formatTime(view.tick)} · T{view.tick}
                        </span>
                    </div>
                    <div class="ark-metric">
                        <span class="ark-metric-label">部署费用</span>
                        <span class="ark-metric-value ark-accent-cyan">
                            {Math.floor(view.dp)} / {view.dpMax}
                        </span>
                    </div>
                    <div class="ark-metric">
                        <span class="ark-metric-label">剩余部署位</span>
                        <span class="ark-metric-value">
                            {view.slotsRemaining === null
                                ? "∞"
                                : `${view.slotsRemaining} / ${view.slotsLimit ?? "∞"}`}
                        </span>
                    </div>
                    <div class="ark-metric">
                        <span class="ark-metric-label">目标生命</span>
                        <span class="ark-metric-value ark-accent-rose">
                            ♥ {view.lpBalance}
                            {view.lpTemporary > 0 ? ` (+${view.lpTemporary})` : ""}
                        </span>
                    </div>
                    <div class="ark-metric">
                        <span class="ark-metric-label">击杀 / 完成 / 总数</span>
                        <span class="ark-metric-value">
                            {view.killed} / {view.finished} / {view.total}
                        </span>
                    </div>
                </div>

                <div class="ark-controls">
                    <button
                        class="ark-btn"
                        onClick={() => {
                            openSetup("scene");
                        }}
                    >
                        战斗配置
                    </button>
                    <button
                        class="ark-btn"
                        onClick={() => {
                            replace(
                                createSandboxScenario({
                                    ...scenario.options,
                                    seed: randomSeed(),
                                }),
                            );
                        }}
                    >
                        重新随机
                    </button>
                    {!preview && (
                        <button
                            class="ark-btn"
                            onClick={() => {
                                controller.reset();
                            }}
                        >
                            重开本局
                        </button>
                    )}
                    {!preview && (
                        <button
                            class="ark-btn"
                            onClick={() => {
                                controller.stepOnce();
                            }}
                        >
                            +1 Tick
                        </button>
                    )}
                    <div class="ark-speeds">
                        {([0.5, 1, 2] as const).map((speed) => (
                            <button
                                key={speed}
                                class={view.speed === speed ? "ark-btn ark-btn-active" : "ark-btn"}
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
                        {preview ? "开始战斗" : view.paused ? "继续" : "暂停"}
                    </button>
                </div>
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
                                <strong>
                                    {view.selectedUnit.skill.active
                                        ? "激活中"
                                        : view.selectedUnit.skill.sp !== null
                                          ? `SP ${Math.floor(view.selectedUnit.skill.sp.current)} / ${view.selectedUnit.skill.sp.max}`
                                          : "未激活"}
                                </strong>
                            </div>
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
                        </div>
                    )}

                    {view.selectedUnit.canRetreatNow && (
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

            <footer class="ark-bottombar">
                <div class="ark-hint">
                    {preview ? (
                        <button
                            class="ark-btn"
                            onClick={() => {
                                openSetup("squad");
                            }}
                        >
                            调整编队 · {scenario.plan.squad.length} 人
                        </button>
                    ) : (
                        "拖动手牌至高亮格，松开后选择朝向"
                    )}
                </div>
                <div class="ark-deck">
                    {view.deck.map((card) => (
                        <HandCard
                            key={card.ref}
                            card={card}
                            active={view.draggingCardRef === card.ref}
                            controller={controller}
                        />
                    ))}
                </div>
            </footer>
        </div>
    );
}

export function HandCard({
    card,
    active,
    controller,
}: {
    readonly card: DeckCardSummary;
    readonly active: boolean;
    readonly controller: SandboxController;
}) {
    return (
        <div
            class={`ark-card ${active ? "ark-card-dragging" : ""}`}
            onPointerDown={(event) => {
                if (event.button !== 0) {
                    return;
                }
                event.preventDefault();
                controller.beginCardDrag(card, event.clientX, event.clientY, event.pointerId);
            }}
        >
            <div class="ark-card-cost">{card.cost}</div>
            <div class="ark-card-name">
                {card.label}
                {card.stock !== 1 && <span class="ark-card-stock">×{card.stock}</span>}
            </div>
            <div class="ark-card-sub">
                {card.cooldownSeconds > 0
                    ? `${card.ready ? "补充" : "再部署"} ${card.cooldownSeconds.toFixed(1)}s`
                    : !card.stockSufficient
                      ? "库存不足"
                      : card.affordable
                        ? ""
                        : "费用不足"}
            </div>
        </div>
    );
}
