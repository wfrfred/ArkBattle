import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { createSandboxScenario } from "./scenario.js";
import { SandboxController } from "./controller.js";
import { formatTime, type UiSnapshot } from "./selectors.js";

export function App() {
    const scenario = useMemo(() => createSandboxScenario(), []);
    const stageHostRef = useRef<HTMLDivElement | null>(null);
    const [ui, setUi] = useState<UiSnapshot | null>(null);

    const controller = useMemo(
        () =>
            new SandboxController(scenario, (snapshot) => {
                setUi(snapshot);
            }),
        [scenario],
    );

    useEffect(() => {
        setUi(controller.readUiSnapshot());
        const host = stageHostRef.current;
        if (host === null) {
            return;
        }

        return controller.mount(host);
    }, [controller]);

    const view = ui ?? controller.readUiSnapshot();

    return (
        <div class="ark-shell">
            <div class="ark-stage-host" ref={stageHostRef} />

            <header class="ark-topbar">
                <div class="ark-brand">
                    <div class="ark-brand-title">{scenario.title}</div>
                    <div class="ark-brand-sub">{scenario.subtitle}</div>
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
                        <span class="ark-metric-label">击杀 / 完成</span>
                        <span class="ark-metric-value">
                            {view.killed} / {view.finished} / {view.total}
                        </span>
                    </div>
                </div>

                <div class="ark-controls">
                    <button
                        class="ark-btn ark-btn-primary"
                        onClick={() => {
                            controller.togglePause();
                        }}
                    >
                        {view.paused ? "继续" : "暂停"}
                    </button>
                    <button
                        class="ark-btn"
                        onClick={() => {
                            controller.stepOnce();
                        }}
                    >
                        +1 Tick
                    </button>
                    {([0.5, 1, 2] as const).map((speed) => (
                        <button
                            key={speed}
                            class={`ark-btn ${view.speed === speed ? "ark-btn-active" : ""}`}
                            onClick={() => {
                                controller.setSpeed(speed);
                            }}
                        >
                            {speed}×
                        </button>
                    ))}
                    <button
                        class="ark-btn ark-btn-danger"
                        onClick={() => {
                            controller.reset();
                        }}
                    >
                        重置
                    </button>
                </div>
            </header>

            <div class="ark-timeline">
                <span class="ark-timeline-label">时间轴回放</span>
                <input
                    class="ark-timeline-slider"
                    type="range"
                    min={0}
                    max={Math.max(0, view.historyLength - 1)}
                    value={view.cursorIndex}
                    onInput={(event) => {
                        controller.seek(Number(event.currentTarget.value));
                    }}
                />
                <span class="ark-timeline-meta">
                    {view.cursorIndex} / {Math.max(0, view.historyLength - 1)}
                </span>
            </div>

            {view.pendingPickerLabel !== null && (
                <div class="ark-banner">
                    正在为 <strong>{view.pendingPickerLabel}</strong> 选择部署朝向：按住向目标方向滑动松手部署（或直接点击箭头），划回中心／点击空白／Esc 取消
                </div>
            )}

            {view.selectedUnit !== null && (
                <aside class="ark-inspector">
                    <div class="ark-inspector-head">
                        <div>
                            <div class="ark-inspector-name">{view.selectedUnit.label}</div>
                            <div class="ark-inspector-id">{view.selectedUnit.unit.definition.id}</div>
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
                                <span>技能 ({view.selectedUnit.skill.trigger ?? "NONE"}){view.selectedUnit.skill.startup ? " · 开场中" : ""}</span>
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
                                {view.selectedUnit.skill.active && view.selectedUnit.skill.hasStop && (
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
                    <div>操作：按住下方干员卡拖到高亮绿格 → 滑拉四向朝向松手部署</div>
                    <div>地形：橙=活性源石 · 褐=沼泽 · 灰=烟雾 · 黑凹=地穴 · 盒=整理箱 · 台=射击台</div>
                </div>

                <div class="ark-deck">
                    {view.deck.map((card) => {
                        const disabled = !card.stockSufficient || !card.ready || !card.affordable;
                        const active = view.draggingCardKey === card.key;

                        return (
                            <div
                                key={card.key}
                                class={`ark-card ${disabled ? "ark-card-disabled" : ""} ${active ? "ark-card-dragging" : ""}`}
                                onPointerDown={(event) => {
                                    if (event.button !== 0 || disabled) {
                                        return;
                                    }
                                    event.preventDefault();
                                    controller.beginCardDrag(
                                        card,
                                        event.clientX,
                                        event.clientY,
                                        event.pointerId,
                                    );
                                }}
                            >
                                <div class="ark-card-cost">{card.cost}</div>
                                <div class="ark-card-name">
                                    {card.label}
                                    {card.stock > 1 ? (
                                        <span class="ark-card-stock">×{card.stock}</span>
                                    ) : null}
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
                    })}
                </div>
            </footer>
        </div>
    );
}
