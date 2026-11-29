import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { State as BattleState } from "@arkbattle/core/battle/index.js";
import * as deployment from "@arkbattle/core/battle/deployment/index.js";
import * as cards from "@arkbattle/core/battle/deployment/deck/card/index.js";
import type { Card } from "@arkbattle/core/battle/deployment/deck/card/index.js";
import type { Ref } from "@arkbattle/core/common/ref.js";
import { TICKS_PER_SECOND } from "@arkbattle/core/tick.js";
import { all as allUnits, ref as unitRef, type Unit } from "@arkbattle/core/unit/index.js";
import { canRetreat, hasDeployable } from "@arkbattle/core/unit/capability/deployable/index.js";
import { hasSkill } from "@arkbattle/core/unit/capability/skill/index.js";
import { hasVitality, resolveDefense, resolveMaxHp, resolveResistance } from "@arkbattle/core/unit/capability/vitality/index.js";
import { hasOffense, resolveAttack } from "@arkbattle/core/unit/capability/offense/index.js";
import { hasOccupancy } from "@arkbattle/core/unit/capability/occupancy/index.js";
import { hasFacing } from "@arkbattle/core/unit/capability/facing/index.js";
import { usedCapacity } from "@arkbattle/core/battle/blocking/index.js";
import { isPresent } from "@arkbattle/core/unit/capability/presence/index.js";
import { blocker } from "@arkbattle/core/unit/capability/blocking/index.js";
import {
    BoardPresentation,
    BoardStage,
    BattleRunner,
    buildPreviewRanges,
    extractSceneEvents,
    projectBattleSnapshot,
    projectRangeTiles,
    unitKeyForId,
    type BoardOverlay,
    type BoardSnapshot,
    type DirectionPickerOverlay,
    type DragGhostOverlay,
    type FacingDirection,
    type PlaybackSpeed,
    type TileCoord,
    type TileHighlight,
    type WorldCoord,
} from "../index.js";
import { createSandboxScenario } from "./scenario.js";

interface DraggingCardState {
    readonly cardRef: Ref<Card>;
    readonly unitDefId: string;
    readonly label: string;
    readonly validTiles: readonly TileCoord[];
    readonly hoveredTile: TileCoord | null;
    readonly worldPosition: WorldCoord;
}

interface PendingDirectionState {
    readonly cardRef: Ref<Card>;
    readonly unitDefId: string;
    readonly label: string;
    readonly tile: TileCoord;
    readonly direction: FacingDirection | null;
    readonly previewRanges: Readonly<Record<FacingDirection, readonly TileCoord[]>>;
}

interface UiSnapshot {
    readonly tick: number;
    readonly historyLength: number;
    readonly cursorIndex: number;
    readonly paused: boolean;
    readonly speed: PlaybackSpeed;
    readonly dp: number;
    readonly dpMax: number;
    readonly slotsRemaining: number | null;
    readonly slotsLimit: number | null;
    readonly lpBalance: number;
    readonly lpTemporary: number;
    readonly killed: number;
    readonly finished: number;
    readonly total: number;
    readonly deck: readonly DeckCardSummary[];
    readonly selectedUnit: SelectedUnitSummary | null;
}

interface DeckCardSummary {
    readonly key: string;
    readonly ref: Ref<Card>;
    readonly unitDefId: string;
    readonly label: string;
    readonly cost: number;
    readonly stock: number;
    readonly cooldownSeconds: number;
    readonly affordable: boolean;
    readonly deployableCount: number;
}

interface SelectedUnitSummary {
    readonly key: string;
    readonly unit: Unit;
    readonly label: string;
    readonly hp: number | null;
    readonly maxHp: number | null;
    readonly atk: number | null;
    readonly def: number | null;
    readonly res: number | null;
    readonly blockCurrent: number | null;
    readonly blockCapacity: number | null;
    readonly tile: TileCoord | null;
    readonly deployDirection: FacingDirection | null;
    readonly horizontalFacing: "LEFT" | "RIGHT" | null;
    readonly canRetreatNow: boolean;
    readonly skill: {
        readonly trigger: "MANUAL" | "AUTO" | "PASSIVE" | null;
        readonly currentSp: number;
        readonly cost: number;
        readonly active: boolean;
        readonly hasStop: boolean;
        readonly hasRetrigger: boolean;
    } | null;
}

function sameTile(left: TileCoord | null, right: TileCoord | null): boolean {
    if (left === right) {
        return true;
    }
    if (left === null || right === null) {
        return false;
    }

    return left[0] === right[0] && left[1] === right[1];
}

function formatTime(tick: number): string {
    const seconds = tick / TICKS_PER_SECOND;
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(1).padStart(4, "0");

    return `${String(mins).padStart(2, "0")}:${secs}`;
}

export function App() {
    const scenario = useMemo(() => createSandboxScenario(), []);
    const stageHostRef = useRef<HTMLDivElement | null>(null);
    const stageRef = useRef<BoardStage | null>(null);

    const runner = useMemo(() => new BattleRunner(scenario.createInitialState()), [scenario]);
    const presentation = useMemo(() => new BoardPresentation(), []);
    const runnerRef = useRef<BattleRunner>(runner);
    const presentationRef = useRef<BoardPresentation>(presentation);
    runnerRef.current = runner;
    presentationRef.current = presentation;
    const lastRevisionRef = useRef<number>(runner.timelineRevision());
    const snapshotCacheRef = useRef<{
        prevState: BattleState;
        prevSnapshot: BoardSnapshot;
        currState: BattleState;
        currSnapshot: BoardSnapshot;
    } | null>(null);

    // Interaction state lives outside BoardStage in this application controller.
    const selectedUnitKeyRef = useRef<string | null>(null);
    const hoveredTileRef = useRef<TileCoord | null>(null);
    const hoveredUnitKeyRef = useRef<string | null>(null);
    const draggingCardRef = useRef<DraggingCardState | null>(null);
    const pendingDirectionRef = useRef<PendingDirectionState | null>(null);

    const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
    const [pendingPickerLabel, setPendingPickerLabel] = useState<string | null>(null);

    const readUiSnapshot = (): UiSnapshot => {
        const runner = runnerRef.current;
        const battle = runner.currentState();
        const dpMax = deployment.dp.resolveMax(battle.deployment.dp);
        const slotsLimit = deployment.slot.resolveLimit(battle);
        const slotsRemaining = deployment.slot.remaining(battle);

        const deck: DeckCardSummary[] = [];
        let index = 0;

        for (const card of cards.all(battle)) {
            const cardRef = cards.ref(card);
            const cost = cards.dp.resolveCost(battle, card);
            const validPositions = cards.positions(battle, cardRef);
            deck.push({
                key: `${card.unitDefinition.id}-${index++}`,
                ref: cardRef,
                unitDefId: card.unitDefinition.id,
                label: scenario.resolveLabel(card.unitDefinition.id),
                cost,
                stock: card.supply.stock,
                cooldownSeconds: card.supply.cooldown / TICKS_PER_SECOND,
                affordable: battle.deployment.dp.balance >= cost,
                deployableCount: validPositions.length,
            });
        }

        let selectedUnit: SelectedUnitSummary | null = null;
        const selectedKey = selectedUnitKeyRef.current;
        if (selectedKey !== null) {
            for (const unit of allUnits(battle)) {
                if (
                    unit.lifecycle === "ACTIVE" &&
                    isPresent(unit) &&
                    unitKeyForId(unit.ref.id) === selectedKey
                ) {
                    const skill = hasSkill(unit)
                        ? {
                              trigger: unit.skill.definition.activation?.trigger ?? null,
                              currentSp: unit.skill.sp?.value ?? 0,
                              cost: unit.skill.definition.activation?.requirement ?? 0,
                              active: unit.skill.activation !== null,
                              hasStop: Boolean(unit.skill.definition.activation?.operations?.STOP),
                              hasRetrigger: Boolean(
                                  unit.skill.definition.activation?.operations?.RETRIGGER,
                              ),
                          }
                        : null;

                    selectedUnit = {
                        key: selectedKey,
                        unit,
                        label: scenario.resolveLabel(unit.definition.id),
                        hp: hasVitality(unit) ? unit.vitality.health.hp : null,
                        maxHp: hasVitality(unit)
                            ? resolveMaxHp(unit.definition.vitality, unit.vitality)
                            : null,
                        atk: hasOffense(unit) ? resolveAttack(battle, unit) : null,
                        def: hasVitality(unit) ? resolveDefense(battle, unit) : null,
                        res: hasVitality(unit) ? resolveResistance(battle, unit) : null,
                        blockCurrent: blocker.hasBlocker(unit)
                            ? usedCapacity(battle, unitRef(unit))
                            : null,
                        blockCapacity: blocker.hasBlocker(unit)
                            ? blocker.resolveCapacity(unit.definition.blocker, unit.blocker)
                            : null,
                        tile: hasOccupancy(unit) ? [unit.occupancy.tile[0], unit.occupancy.tile[1]] : null,
                        deployDirection: hasOccupancy(unit) ? unit.occupancy.direction : null,
                        horizontalFacing: hasFacing(unit) ? unit.facing.direction : null,
                        canRetreatNow: hasDeployable(unit) && canRetreat(battle, unitRef(unit)),
                        skill,
                    };
                    break;
                }
            }
        }

        return {
            tick: battle.tick,
            historyLength: runner.historyLength(),
            cursorIndex: runner.cursorIndex(),
            paused: runner.isPaused(),
            speed: runner.playbackSpeed(),
            dp: battle.deployment.dp.balance,
            dpMax,
            slotsRemaining,
            slotsLimit,
            lpBalance: battle.lifePoints.balance,
            lpTemporary: battle.lifePoints.temporary,
            killed: battle.statistics.killed,
            finished: battle.statistics.finished,
            total: battle.statistics.total,
            deck,
            selectedUnit,
        };
    };

    const [ui, setUi] = useState<UiSnapshot>(() => readUiSnapshot());

    const syncUi = () => {
        setUi(readUiSnapshot());
    };

    const buildOverlay = (battle: BattleState): BoardOverlay => {
        const highlights: TileHighlight[] = [];
        let dragGhost: DragGhostOverlay | null = null;
        let directionPicker: DirectionPickerOverlay | null = null;

        const dragging = draggingCardRef.current;
        if (dragging !== null) {
            for (const tile of dragging.validTiles) {
                highlights.push({ position: tile, kind: "DEPLOY_VALID" });
            }

            const valid =
                dragging.hoveredTile !== null &&
                dragging.validTiles.some((t) => sameTile(t, dragging.hoveredTile));
            dragGhost = {
                label: dragging.label,
                side: "ALLY",
                tile: dragging.hoveredTile,
                valid,
                worldPosition: dragging.worldPosition,
            };
        }

        const pending = pendingDirectionRef.current;
        if (pending !== null) {
            directionPicker = {
                tile: pending.tile,
                direction: pending.direction,
                previewRanges: pending.previewRanges,
                label: pending.label,
            };
        }

        const selectedKey = selectedUnitKeyRef.current;
        if (selectedKey !== null && dragging === null && pending === null) {
            for (const unit of allUnits(battle)) {
                if (unit.lifecycle !== "ACTIVE" || unitKeyForId(unit.ref.id) !== selectedKey) {
                    continue;
                }

                if (hasOccupancy(unit) && unit.occupancy.direction !== null) {
                    const attackRange = scenario.attackRangesByUnitDefId.get(unit.definition.id);
                    if (attackRange !== undefined) {
                        for (const tile of projectRangeTiles(
                            battle.battlefield.map,
                            [unit.occupancy.tile[0], unit.occupancy.tile[1]],
                            attackRange,
                            unit.occupancy.direction,
                        )) {
                            highlights.push({ position: tile, kind: "RANGE" });
                        }
                    }

                    const skillRange = scenario.skillRangesByUnitDefId.get(unit.definition.id);
                    if (skillRange !== undefined && hasSkill(unit) && unit.skill.activation !== null) {
                        for (const tile of projectRangeTiles(
                            battle.battlefield.map,
                            [unit.occupancy.tile[0], unit.occupancy.tile[1]],
                            skillRange,
                            unit.occupancy.direction,
                        )) {
                            highlights.push({ position: tile, kind: "RANGE_SKILL" });
                        }
                    }
                }

                break;
            }
        }

        return {
            highlights,
            selectedUnitKey: selectedKey,
            hoveredTile: dragging === null && pending === null ? hoveredTileRef.current : null,
            hoveredUnitKey: hoveredUnitKeyRef.current,
            dragGhost,
            directionPicker,
        };
    };

    const getSnapshots = (
        prevState: BattleState,
        currState: BattleState,
    ): { readonly prev: BoardSnapshot; readonly curr: BoardSnapshot } => {
        const cached = snapshotCacheRef.current;
        if (cached !== null && cached.prevState === prevState && cached.currState === currState) {
            return { prev: cached.prevSnapshot, curr: cached.currSnapshot };
        }

        const prevSnapshot =
            cached !== null && cached.currState === prevState
                ? cached.currSnapshot
                : projectBattleSnapshot(prevState, scenario.resolveLabel);
        const currSnapshot =
            prevState === currState
                ? prevSnapshot
                : projectBattleSnapshot(currState, scenario.resolveLabel);

        snapshotCacheRef.current = {
            prevState,
            prevSnapshot,
            currState,
            currSnapshot,
        };

        return { prev: prevSnapshot, curr: currSnapshot };
    };

    useEffect(() => {
        const host = stageHostRef.current;
        if (host === null) {
            return;
        }

        const stage = new BoardStage({
            container: host,
            handlers: {
                onHoverTile(tile) {
                    hoveredTileRef.current = tile;
                },
                onHoverUnit(unitKey) {
                    hoveredUnitKeyRef.current = unitKey;
                },
                onSelectUnit(unitKey) {
                    selectedUnitKeyRef.current = unitKey;
                    syncUi();
                },
                onDragMove(tile, world) {
                    const current = draggingCardRef.current;
                    if (current === null) {
                        return;
                    }

                    draggingCardRef.current = {
                        ...current,
                        hoveredTile: tile,
                        worldPosition: world,
                    };
                },
                onDrop(tile) {
                    const current = draggingCardRef.current;
                    draggingCardRef.current = null;
                    setDraggingCardId(null);

                    if (current === null || tile === null) {
                        runnerRef.current.setTimeScale(1);

                        return;
                    }

                    const battle = runnerRef.current.currentState();
                    const validNow = cards
                        .positions(battle, current.cardRef)
                        .some((pos) => sameTile([pos[0], pos[1]], tile));
                    if (!validNow) {
                        runnerRef.current.setTimeScale(1);

                        return;
                    }

                    const relativeRange = scenario.attackRangesByUnitDefId.get(current.unitDefId) ?? [
                        [0, 0],
                    ];
                    pendingDirectionRef.current = {
                        cardRef: current.cardRef,
                        unitDefId: current.unitDefId,
                        label: current.label,
                        tile,
                        direction: null,
                        previewRanges: buildPreviewRanges(battle.battlefield.map, tile, relativeRange),
                    };
                    setPendingPickerLabel(current.label);
                },
                onDragCancel() {
                    draggingCardRef.current = null;
                    setDraggingCardId(null);
                    runnerRef.current.setTimeScale(1);
                },
                onDirectionHover(direction) {
                    const pending = pendingDirectionRef.current;
                    if (pending === null) {
                        return;
                    }

                    pendingDirectionRef.current = { ...pending, direction };
                },
                onDirectionConfirm(direction) {
                    const pending = pendingDirectionRef.current;
                    pendingDirectionRef.current = null;
                    setPendingPickerLabel(null);
                    runnerRef.current.setTimeScale(1);
                    if (pending === null) {
                        return;
                    }

                    const accepted = runnerRef.current.enqueue({
                        type: "DEPLOY_UNIT",
                        ref: pending.cardRef,
                        tilePosition: [pending.tile[0], pending.tile[1]],
                        direction,
                    });
                    if (accepted && runnerRef.current.isPaused()) {
                        const stepped = runnerRef.current.stepOnce();
                        presentationRef.current.ingestEvents(extractSceneEvents(stepped));
                    }

                    syncUi();
                },
                onDirectionCancel() {
                    draggingCardRef.current = null;
                    pendingDirectionRef.current = null;
                    setDraggingCardId(null);
                    setPendingPickerLabel(null);
                    runnerRef.current.setTimeScale(1);
                },
            },
        });
        stageRef.current = stage;

        let rafId = 0;
        let lastTime = performance.now();
        let lastUiSync = lastTime;

        const frame = (now: number) => {
            const dt = (now - lastTime) / 1000;
            lastTime = now;

            const runner = runnerRef.current;
            const presentation = presentationRef.current;

            const revision = runner.timelineRevision();
            if (revision !== lastRevisionRef.current) {
                lastRevisionRef.current = revision;
                presentation.reset();
            }

            const { stepped, alpha } = runner.advanceRealTime(dt);
            for (const steppedState of stepped) {
                presentation.ingestEvents(extractSceneEvents(steppedState));
            }

            if (!runner.isPaused()) {
                presentation.advance(dt);
            }

            const prevState = runner.previousState();
            const currState = runner.currentState();
            const { prev, curr } = getSnapshots(prevState, currState);
            const scene = presentation.composeScene(prev, curr, alpha, buildOverlay(currState));

            stage.render(scene, dt);

            if (stepped.length > 0 && now - lastUiSync >= 90) {
                lastUiSync = now;
                syncUi();
            }

            rafId = window.requestAnimationFrame(frame);
        };

        rafId = window.requestAnimationFrame(frame);

        return () => {
            window.cancelAnimationFrame(rafId);
            stage.dispose();
            stageRef.current = null;
        };
    }, [scenario]);

    const handleCardPointerDown = (card: DeckCardSummary, event: PointerEvent) => {
        if (event.button !== 0 || card.stock <= 0 || card.deployableCount === 0) {
            return;
        }

        event.preventDefault();
        pendingDirectionRef.current = null;
        setPendingPickerLabel(null);
        selectedUnitKeyRef.current = null;

        const battle = runnerRef.current.currentState();
        const validTiles = cards
            .positions(battle, card.ref)
            .map((pos): TileCoord => [pos[0], pos[1]]);

        draggingCardRef.current = {
            cardRef: card.ref,
            unitDefId: card.unitDefId,
            label: card.label,
            validTiles,
            hoveredTile: null,
            worldPosition: [0, 0],
        };
        setDraggingCardId(card.key);
        runnerRef.current.setTimeScale(0.2);
        stageRef.current?.beginExternalDrag(event.clientX, event.clientY, event.pointerId);
        syncUi();
    };

    const handleTogglePause = () => {
        runnerRef.current.togglePaused();
        syncUi();
    };

    const handleStepOnce = () => {
        runnerRef.current.setPaused(true);
        const stepped = runnerRef.current.stepOnce();
        presentationRef.current.ingestEvents(extractSceneEvents(stepped));
        presentationRef.current.advance(1 / TICKS_PER_SECOND);
        syncUi();
    };

    const handleSpeed = (speed: PlaybackSpeed) => {
        runnerRef.current.setSpeed(speed);
        syncUi();
    };

    const handleSeek = (index: number) => {
        draggingCardRef.current = null;
        pendingDirectionRef.current = null;
        setDraggingCardId(null);
        setPendingPickerLabel(null);
        stageRef.current?.cancelInteraction();
        runnerRef.current.setTimeScale(1);
        runnerRef.current.seek(index);
        presentationRef.current.reset();
        lastRevisionRef.current = runnerRef.current.timelineRevision();
        syncUi();
    };

    const handleReset = () => {
        selectedUnitKeyRef.current = null;
        draggingCardRef.current = null;
        pendingDirectionRef.current = null;
        setDraggingCardId(null);
        setPendingPickerLabel(null);
        stageRef.current?.cancelInteraction();
        runnerRef.current.setTimeScale(1);
        runnerRef.current.reset(scenario.createInitialState());
        runnerRef.current.setPaused(false);
        presentationRef.current.reset();
        lastRevisionRef.current = runnerRef.current.timelineRevision();
        snapshotCacheRef.current = null;
        syncUi();
    };

    const handleRetreatSelected = () => {
        const selected = ui.selectedUnit;
        if (selected === null || !hasDeployable(selected.unit) || !selected.canRetreatNow) {
            return;
        }

        const accepted = runnerRef.current.enqueue({
            type: "RETREAT_UNIT",
            ref: unitRef(selected.unit),
        });
        if (!accepted) {
            return;
        }
        selectedUnitKeyRef.current = null;
        if (runnerRef.current.isPaused()) {
            const stepped = runnerRef.current.stepOnce();
            presentationRef.current.ingestEvents(extractSceneEvents(stepped));
        }

        syncUi();
    };

    const handleSkillOperation = (operation: "ACTIVATE" | "STOP" | "RETRIGGER") => {
        const selected = ui.selectedUnit;
        if (selected === null || !hasSkill(selected.unit)) {
            return;
        }

        runnerRef.current.enqueue({
            type: "SKILL",
            ref: unitRef(selected.unit),
            operation,
        });
        if (runnerRef.current.isPaused()) {
            const stepped = runnerRef.current.stepOnce();
            presentationRef.current.ingestEvents(extractSceneEvents(stepped));
        }

        syncUi();
    };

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
                            {formatTime(ui.tick)} · T{ui.tick}
                        </span>
                    </div>
                    <div class="ark-metric">
                        <span class="ark-metric-label">部署费用</span>
                        <span class="ark-metric-value ark-accent-cyan">
                            {Math.floor(ui.dp)} / {ui.dpMax}
                        </span>
                    </div>
                    <div class="ark-metric">
                        <span class="ark-metric-label">剩余部署位</span>
                        <span class="ark-metric-value">
                            {ui.slotsRemaining === null
                                ? "∞"
                                : `${ui.slotsRemaining} / ${ui.slotsLimit ?? "∞"}`}
                        </span>
                    </div>
                    <div class="ark-metric">
                        <span class="ark-metric-label">目标生命</span>
                        <span class="ark-metric-value ark-accent-rose">
                            ♥ {ui.lpBalance}
                            {ui.lpTemporary > 0 ? ` (+${ui.lpTemporary})` : ""}
                        </span>
                    </div>
                    <div class="ark-metric">
                        <span class="ark-metric-label">击杀 / 完成</span>
                        <span class="ark-metric-value">
                            {ui.killed} / {ui.finished} / {ui.total}
                        </span>
                    </div>
                </div>

                <div class="ark-controls">
                    <button class="ark-btn ark-btn-primary" onClick={handleTogglePause}>
                        {ui.paused ? "继续" : "暂停"}
                    </button>
                    <button class="ark-btn" onClick={handleStepOnce}>
                        +1 Tick
                    </button>
                    {([0.5, 1, 2] as const).map((speed) => (
                        <button
                            key={speed}
                            class={`ark-btn ${ui.speed === speed ? "ark-btn-active" : ""}`}
                            onClick={() => {
                                handleSpeed(speed);
                            }}
                        >
                            {speed}×
                        </button>
                    ))}
                    <button class="ark-btn ark-btn-danger" onClick={handleReset}>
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
                    max={Math.max(0, ui.historyLength - 1)}
                    value={ui.cursorIndex}
                    onInput={(event) => {
                        const value = Number(event.currentTarget.value);
                        handleSeek(value);
                    }}
                />
                <span class="ark-timeline-meta">
                    {ui.cursorIndex} / {Math.max(0, ui.historyLength - 1)}
                </span>
            </div>

            {pendingPickerLabel !== null && (
                <div class="ark-banner">
                    正在为 <strong>{pendingPickerLabel}</strong> 选择部署朝向：按住向目标方向滑动松手部署（或直接点击箭头），划回中心／点击空白／Esc 取消
                </div>
            )}

            {ui.selectedUnit !== null && (
                <aside class="ark-inspector">
                    <div class="ark-inspector-head">
                        <div>
                            <div class="ark-inspector-name">{ui.selectedUnit.label}</div>
                            <div class="ark-inspector-id">{ui.selectedUnit.unit.definition.id}</div>
                        </div>
                        <button
                            class="ark-btn ark-btn-ghost"
                            onClick={() => {
                                selectedUnitKeyRef.current = null;
                                syncUi();
                            }}
                        >
                            ✕
                        </button>
                    </div>

                    <div class="ark-stat-grid">
                        {ui.selectedUnit.hp !== null && (
                            <div class="ark-stat">
                                <span>HP</span>
                                <strong>
                                    {Math.ceil(ui.selectedUnit.hp)} / {Math.round(ui.selectedUnit.maxHp ?? 0)}
                                </strong>
                            </div>
                        )}
                        {ui.selectedUnit.atk !== null && (
                            <div class="ark-stat">
                                <span>ATK</span>
                                <strong>{Math.round(ui.selectedUnit.atk)}</strong>
                            </div>
                        )}
                        {ui.selectedUnit.def !== null && (
                            <div class="ark-stat">
                                <span>DEF / RES</span>
                                <strong>
                                    {Math.round(ui.selectedUnit.def)} / {Math.round(ui.selectedUnit.res ?? 0)}
                                </strong>
                            </div>
                        )}
                        {ui.selectedUnit.blockCapacity !== null && (
                            <div class="ark-stat">
                                <span>阻挡</span>
                                <strong>
                                    {ui.selectedUnit.blockCurrent} / {ui.selectedUnit.blockCapacity}
                                </strong>
                            </div>
                        )}
                        {ui.selectedUnit.tile !== null && (
                            <div class="ark-stat">
                                <span>占格 / 朝向</span>
                                <strong>
                                    [{ui.selectedUnit.tile[0]}, {ui.selectedUnit.tile[1]}] ·{" "}
                                    {ui.selectedUnit.deployDirection ?? "-"}
                                </strong>
                            </div>
                        )}
                        {ui.selectedUnit.horizontalFacing !== null && (
                            <div class="ark-stat">
                                <span>面向 (Facing)</span>
                                <strong>{ui.selectedUnit.horizontalFacing}</strong>
                            </div>
                        )}
                    </div>

                    {ui.selectedUnit.skill !== null && (
                        <div class="ark-skill-box">
                            <div class="ark-skill-meta">
                                <span>技能 ({ui.selectedUnit.skill.trigger ?? "NONE"})</span>
                                <strong>
                                    {ui.selectedUnit.skill.active
                                        ? "激活中"
                                        : `SP ${Math.floor(ui.selectedUnit.skill.currentSp)} / ${ui.selectedUnit.skill.cost}`}
                                </strong>
                            </div>
                            <div class="ark-inspector-actions">
                                {ui.selectedUnit.skill.trigger === "MANUAL" &&
                                    !ui.selectedUnit.skill.active && (
                                        <button
                                            class="ark-btn ark-btn-primary"
                                            onClick={() => {
                                                handleSkillOperation("ACTIVATE");
                                            }}
                                        >
                                            发送发动技能命令
                                        </button>
                                    )}
                                {ui.selectedUnit.skill.active && ui.selectedUnit.skill.hasStop && (
                                    <button
                                        class="ark-btn"
                                        onClick={() => {
                                            handleSkillOperation("STOP");
                                        }}
                                    >
                                        手动关闭技能
                                    </button>
                                )}
                                {ui.selectedUnit.skill.active &&
                                    ui.selectedUnit.skill.hasRetrigger && (
                                        <button
                                            class="ark-btn"
                                            onClick={() => {
                                                handleSkillOperation("RETRIGGER");
                                            }}
                                        >
                                            重触发技能
                                        </button>
                                    )}
                            </div>
                        </div>
                    )}

                    {ui.selectedUnit.canRetreatNow && (
                        <button
                            class="ark-btn ark-btn-danger ark-btn-full"
                            onClick={handleRetreatSelected}
                        >
                            撤退单位
                        </button>
                    )}
                </aside>
            )}

            <footer class="ark-bottombar">
                <div class="ark-hint">
                    <div>操作：按住下方干员卡拖到高亮绿格 → 移动选四向朝向 → 左键确认</div>
                    <div>地形：橙=活性源石 · 褐=沼泽 · 灰=烟雾 · 黑凹=地穴 · 盒=整理箱 · 台=射击台</div>
                </div>

                <div class="ark-deck">
                    {ui.deck.map((card) => {
                        const disabled = card.stock <= 0 || card.deployableCount === 0;
                        const active = draggingCardId === card.key;

                        return (
                            <div
                                key={card.key}
                                class={`ark-card ${disabled ? "ark-card-disabled" : ""} ${active ? "ark-card-dragging" : ""}`}
                                onPointerDown={(event) => {
                                    handleCardPointerDown(card, event);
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
                                        ? `再部署 ${card.cooldownSeconds.toFixed(1)}s`
                                        : card.stock <= 0
                                          ? "已部署"
                                          : card.affordable
                                            ? `可放 ${card.deployableCount} 格`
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
