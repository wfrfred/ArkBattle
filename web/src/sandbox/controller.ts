import type { State as BattleState } from "arkbattle/core/battle/index.js";
import * as cards from "arkbattle/core/battle/deployment/deck/card/index.js";
import type { Card } from "arkbattle/core/battle/deployment/deck/card/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import { all as allUnits, ref as unitRef } from "arkbattle/core/unit/index.js";
import { canRetreat, hasDeployable } from "arkbattle/core/unit/capability/deployable/index.js";
import { hasSkill } from "arkbattle/core/unit/capability/skill/index.js";
import { hasOccupancy } from "arkbattle/core/unit/capability/occupancy/index.js";
import { hasRange, hasRangeDefinition, resolveRangeTiles } from "arkbattle/core/unit/capability/range/index.js";
import {
    BoardPresentation,
    BoardStage,
    type BoardInteractionHandlers,
    type BoardOverlay,
    type BoardSnapshot,
    type DirectionPickerOverlay,
    type DragGhostOverlay,
    type FacingDirection,
    type TileCoord,
    type TileHighlight,
    type WorldCoord,
} from "../index.js";
import {
    BattleRunner,
    buildPreviewRanges,
    extractSceneEvents,
    projectBattleSnapshot,
    projectRangeTiles,
    SpineProjection,
    unitKeyForId,
    type PlaybackSpeed,
} from "../integration.js";
import { SpineUnitRenderer } from "../spine/unit-renderer.js";
import type { SandboxScenario } from "./scenario.js";
import { selectUiSnapshot, type DeckCardSummary, type UiSnapshot } from "./selectors.js";

interface DraggingCardState {
    readonly key: string;
    readonly cardRef: Ref<Card>;
    readonly label: string;
    readonly validTiles: readonly TileCoord[];
    readonly hoveredTile: TileCoord | null;
    readonly worldPosition: WorldCoord | null;
}

interface PendingDirectionState {
    readonly cardRef: Ref<Card>;
    readonly label: string;
    readonly tile: TileCoord;
    readonly direction: FacingDirection | null;
    readonly previewRanges: Readonly<Record<FacingDirection, readonly TileCoord[]>>;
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

/**
 * Sandbox application controller: owns UI interaction state (selection, card drag,
 * facing picker, command orchestration) while leaving battle truth in BattleRunner
 * and 3D rendering in BoardStage.
 */
export class SandboxController {
    private readonly runner: BattleRunner;
    private readonly presentation = new BoardPresentation();
    private readonly spineProjection: SpineProjection;
    private readonly scenario: SandboxScenario;
    private readonly onUiChange: (snapshot: UiSnapshot) => void;

    private stage: BoardStage | null = null;
    private rafId = 0;
    private lastRevision: number;
    private snapshotCache: {
        prevState: BattleState;
        prevSnapshot: BoardSnapshot;
        currState: BattleState;
        currSnapshot: BoardSnapshot;
    } | null = null;

    private selectedUnitKey: string | null = null;
    private hoveredTile: TileCoord | null = null;
    private hoveredUnitKey: string | null = null;
    private draggingCard: DraggingCardState | null = null;
    private pendingDirection: PendingDirectionState | null = null;

    constructor(scenario: SandboxScenario, onUiChange: (snapshot: UiSnapshot) => void) {
        this.scenario = scenario;
        this.onUiChange = onUiChange;
        this.runner = new BattleRunner(scenario.createInitialState());
        this.spineProjection = new SpineProjection(this.runner.currentState(), scenario.resolveSpineSkillSlot);
        this.lastRevision = this.runner.timelineRevision();
    }

    currentState(): BattleState {
        return this.runner.currentState();
    }

    readUiSnapshot(): UiSnapshot {
        return selectUiSnapshot(
            this.runner,
            this.scenario,
            this.selectedUnitKey,
            this.draggingCard?.key ?? null,
            this.pendingDirection?.label ?? null,
        );
    }

    mount(container: HTMLElement): () => void {
        const spineRenderer = new SpineUnitRenderer({ resourceBaseUrl: "/__arkbattle-spine/" });
        this.spineProjection.reset(this.runner.currentState());
        const stage = new BoardStage({
            container,
            handlers: this.buildInteractionHandlers(),
            unitRenderer: spineRenderer,
        });
        this.stage = stage;

        let lastTime = performance.now();
        let lastUiSync = lastTime;

        const frame = (now: number) => {
            const dt = (now - lastTime) / 1000;
            lastTime = now;

            const anchor = this.runner.currentState();
            const { stepped, alpha } = this.runner.advanceRealTime(dt);
            this.ingestStepped(anchor, stepped);
            if (!this.runner.isPaused()) {
                this.presentation.advance(dt);
            }

            const prevState = this.runner.previousState();
            const currState = this.runner.currentState();
            const { prev, curr } = this.getSnapshots(prevState, currState);
            const scene = this.presentation.composeScene(
                prev,
                curr,
                alpha,
                this.buildOverlay(currState),
            );
            spineRenderer.setFrame(this.spineProjection.frame(prevState, alpha));
            stage.render(scene, dt);

            if (stepped.length > 0 && now - lastUiSync >= 90) {
                lastUiSync = now;
                this.emitUi();
            }

            this.rafId = window.requestAnimationFrame(frame);
        };

        this.rafId = window.requestAnimationFrame(frame);

        return () => {
            window.cancelAnimationFrame(this.rafId);
            stage.dispose();
            this.stage = null;
        };
    }

    beginCardDrag(card: DeckCardSummary, clientX: number, clientY: number, pointerId: number): void {
        const battle = this.runner.currentState();
        const validTiles = cards.positions(battle, card.ref);
        if (validTiles.length === 0) {
            return;
        }

        this.pendingDirection = null;
        this.selectedUnitKey = null;

        this.draggingCard = {
            key: card.key,
            cardRef: card.ref,
            label: card.label,
            validTiles,
            hoveredTile: null,
            worldPosition: null,
        };
        this.runner.setTimeScale(0.2);
        this.stage?.beginExternalDrag(clientX, clientY, pointerId);
        this.emitUi();
    }

    selectUnit(unitKey: string | null): void {
        this.selectedUnitKey = unitKey;
        this.emitUi();
    }

    clearSelection(): void {
        this.selectUnit(null);
    }

    togglePause(): void {
        this.runner.togglePaused();
        this.emitUi();
    }

    stepOnce(): void {
        this.runner.setPaused(true);
        this.stepRunnerOnce();
        this.presentation.advance(1 / TICKS_PER_SECOND);
        this.emitUi();
    }

    setSpeed(speed: PlaybackSpeed): void {
        this.runner.setSpeed(speed);
        this.emitUi();
    }

    seek(index: number): void {
        this.selectedUnitKey = null;
        this.draggingCard = null;
        this.pendingDirection = null;
        this.stage?.cancelInteraction();
        this.runner.setTimeScale(1);
        this.runner.seek(index);
        this.presentation.reset();
        this.spineProjection.reset(this.runner.currentState());
        this.lastRevision = this.runner.timelineRevision();
        this.emitUi();
    }

    reset(): void {
        this.selectedUnitKey = null;
        this.draggingCard = null;
        this.pendingDirection = null;
        this.stage?.cancelInteraction();
        this.runner.setTimeScale(1);
        this.runner.reset(this.scenario.createInitialState());
        this.runner.setPaused(false);
        this.presentation.reset();
        this.spineProjection.reset(this.runner.currentState());
        this.lastRevision = this.runner.timelineRevision();
        this.snapshotCache = null;
        this.emitUi();
    }

    retreatSelected(): void {
        const selected = this.readUiSnapshot().selectedUnit;
        if (selected === null || !hasDeployable(selected.unit) || !selected.canRetreatNow) {
            return;
        }
        if (!canRetreat(this.runner.currentState(), unitRef(selected.unit))) {
            return;
        }

        this.runner.enqueue({
            type: "RETREAT_UNIT",
            ref: unitRef(selected.unit),
        });
        this.selectedUnitKey = null;
        if (this.runner.isPaused()) {
            this.stepRunnerOnce();
        }

        this.emitUi();
    }

    operateSelectedSkill(operation: "ACTIVATE" | "STOP" | "RETRIGGER"): void {
        const selected = this.readUiSnapshot().selectedUnit;
        if (selected === null || !hasSkill(selected.unit)) {
            return;
        }

        this.runner.enqueue({
            type: "SKILL",
            ref: unitRef(selected.unit),
            operation,
        });
        if (this.runner.isPaused()) {
            this.stepRunnerOnce();
        }

        this.emitUi();
    }

    private emitUi(): void {
        this.onUiChange(this.readUiSnapshot());
    }

    private stepRunnerOnce(): void {
        const anchor = this.runner.currentState();
        this.ingestStepped(anchor, [this.runner.stepOnce()]);
    }

    private ingestStepped(anchor: BattleState, stepped: readonly BattleState[]): void {
        const revision = this.runner.timelineRevision();
        if (revision !== this.lastRevision) {
            this.lastRevision = revision;
            this.presentation.reset();
            // Reset at the pre-step anchor, not at the newly produced state:
            // the first tick on the new branch still has real animation cues.
            this.spineProjection.reset(anchor);
            // Clear stale selection whenever the timeline jumps or forks so reused IDs never bind wrongly.
            this.selectedUnitKey = null;
            this.snapshotCache = null;
        }

        for (const state of stepped) {
            this.presentation.ingestEvents(extractSceneEvents(state));
            this.spineProjection.ingest(state);
            if (this.draggingCard !== null) {
                this.draggingCard = {
                    ...this.draggingCard,
                    validTiles: cards.positions(state, this.draggingCard.cardRef),
                };
            }
        }
    }

    private getSnapshots(
        prevState: BattleState,
        currState: BattleState,
    ): { readonly prev: BoardSnapshot; readonly curr: BoardSnapshot } {
        const cached = this.snapshotCache;
        if (cached !== null && cached.prevState === prevState && cached.currState === currState) {
            return { prev: cached.prevSnapshot, curr: cached.currSnapshot };
        }

        const prevSnapshot =
            cached !== null && cached.currState === prevState
                ? cached.currSnapshot
                : projectBattleSnapshot(prevState, this.scenario.resolveLabel);
        const currSnapshot =
            prevState === currState
                ? prevSnapshot
                : projectBattleSnapshot(currState, this.scenario.resolveLabel);

        this.snapshotCache = {
            prevState,
            prevSnapshot,
            currState,
            currSnapshot,
        };

        return { prev: prevSnapshot, curr: currSnapshot };
    }

    private buildOverlay(battle: BattleState): BoardOverlay {
        const highlights: TileHighlight[] = [];
        let dragGhost: DragGhostOverlay | null = null;
        let directionPicker: DirectionPickerOverlay | null = null;

        const dragging = this.draggingCard;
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

        const pending = this.pendingDirection;
        if (pending !== null) {
            directionPicker = {
                tile: pending.tile,
                direction: pending.direction,
                previewRanges: pending.previewRanges,
                label: pending.label,
            };
        }

        const selectedKey = this.selectedUnitKey;
        if (selectedKey !== null && dragging === null && pending === null) {
            for (const unit of allUnits(battle)) {
                if (unit.lifecycle !== "ACTIVE" || unitKeyForId(unit.ref.id) !== selectedKey) {
                    continue;
                }

                if (hasOccupancy(unit) && unit.occupancy.direction !== null) {
                    // The actual current attack/healing range belongs to the Unit's Range capability.
                    // A device's independent effect area is a preview, not an attack range.
                    const range = hasRange(unit)
                        ? resolveRangeTiles(unit)
                        : this.scenario.effectPreviewsByUnitDefId.get(unit.definition.id);
                    if (range !== undefined) {
                        for (const tile of projectRangeTiles(
                            battle.battlefield.map,
                            [unit.occupancy.tile[0], unit.occupancy.tile[1]],
                            range,
                            unit.occupancy.direction,
                        )) {
                            highlights.push({ position: tile, kind: "RANGE" });
                        }
                    }

                    const skillPreview = this.scenario.skillPreviewsByUnitDefId.get(
                        unit.definition.id,
                    );
                    if (
                        skillPreview !== undefined &&
                        hasSkill(unit) &&
                        unit.skill.activation !== null
                    ) {
                        for (const tile of projectRangeTiles(
                            battle.battlefield.map,
                            [unit.occupancy.tile[0], unit.occupancy.tile[1]],
                            skillPreview,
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
            hoveredTile: dragging === null && pending === null ? this.hoveredTile : null,
            hoveredUnitKey: this.hoveredUnitKey,
            dragGhost,
            directionPicker,
        };
    }

    private buildInteractionHandlers(): BoardInteractionHandlers {
        return {
            onHoverTile: (tile) => {
                this.hoveredTile = tile;
            },
            onHoverUnit: (unitKey) => {
                this.hoveredUnitKey = unitKey;
            },
            onSelectUnit: (unitKey) => {
                this.selectUnit(unitKey);
            },
            onDragMove: (tile, world) => {
                if (this.draggingCard === null) {
                    return;
                }

                this.draggingCard = {
                    ...this.draggingCard,
                    hoveredTile: tile,
                    worldPosition: world,
                };
            },
            onDrop: (tile) => {
                const current = this.draggingCard;
                this.draggingCard = null;

                if (current === null || tile === null) {
                    this.runner.setTimeScale(1);
                    this.emitUi();

                    return;
                }

                const battle = this.runner.currentState();
                const card = current.cardRef.get(battle);
                if (
                    card === undefined ||
                    !cards.canDeploy(battle, {
                        card: current.cardRef,
                        tilePosition: tile,
                        direction: null,
                        quote: null,
                        restrictions: [],
                    })
                ) {
                    this.runner.setTimeScale(1);
                    this.emitUi();

                    return;
                }

                const definition = card.unitDefinition;
                const relativeRange = hasRangeDefinition(definition)
                    ? definition.range.tiles
                    : (this.scenario.effectPreviewsByUnitDefId.get(definition.id) ?? []);
                this.pendingDirection = {
                    cardRef: current.cardRef,
                    label: current.label,
                    tile,
                    direction: null,
                    previewRanges: buildPreviewRanges(battle.battlefield.map, tile, relativeRange),
                };
                this.emitUi();
            },
            onDragCancel: () => {
                this.draggingCard = null;
                this.runner.setTimeScale(1);
                this.emitUi();
            },
            onDirectionHover: (direction) => {
                if (this.pendingDirection === null) {
                    return;
                }

                this.pendingDirection = { ...this.pendingDirection, direction };
            },
            onDirectionConfirm: (direction) => {
                const pending = this.pendingDirection;
                this.pendingDirection = null;
                this.runner.setTimeScale(1);
                if (pending === null) {
                    this.emitUi();

                    return;
                }

                this.runner.enqueue({
                    type: "DEPLOY_UNIT",
                    ref: pending.cardRef,
                    tilePosition: [pending.tile[0], pending.tile[1]],
                    direction,
                });
                if (this.runner.isPaused()) {
                    this.stepRunnerOnce();
                }

                this.emitUi();
            },
            onDirectionCancel: () => {
                this.draggingCard = null;
                this.pendingDirection = null;
                this.runner.setTimeScale(1);
                this.emitUi();
            },
        };
    }
}
