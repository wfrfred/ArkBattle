import type { Command, State as BattleState } from "arkbattle/core/battle/index.js";
import * as cards from "arkbattle/core/battle/deployment/deck/card/index.js";
import type { Card } from "arkbattle/core/battle/deployment/deck/card/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import { all as allUnits, ref as unitRef } from "arkbattle/core/unit/index.js";
import { canRetreat, hasDeployable } from "arkbattle/core/unit/capability/deployable/index.js";
import { hasDirection } from "arkbattle/core/unit/capability/occupancy/index.js";
import { isPresent } from "arkbattle/core/unit/capability/presence/index.js";
import {
    hasRange,
    hasRangeDefinition,
    resolveRangeTiles,
} from "arkbattle/core/unit/capability/range/index.js";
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
} from "arkbattle-web";
import {
    BattleRunner,
    buildPreviewRanges,
    projectRangeTiles,
    BattleProjection,
    unitKeyForId,
    type PlaybackSpeed,
} from "arkbattle-web/integration";
import { SpineUnitRenderer, type SpinePreload } from "arkbattle-web/spine";
import { FxRenderer } from "arkbattle-web/fx";
import type { SandboxScenario } from "./scenario.js";
import {
    hasAlliedSkill,
    selectUiSnapshot,
    type DeckCardSummary,
    type UiSnapshot,
} from "./selectors.js";

import {
    autoFormation,
    deployFormation,
    placementOptions,
    retainFormation,
    type Formation,
} from "./formation.js";
import { previewScene } from "./preview.js";
import { routeTiles } from "./waves.js";

function manualSkillRequests(battle: BattleState): Command[] {
    const commands: Command[] = [];
    for (const unit of allUnits(battle)) {
        if (
            unit.lifecycle === "ACTIVE" &&
            hasDeployable(unit) &&
            hasAlliedSkill(unit) &&
            unit.skill.definition.activation?.trigger === "MANUAL"
        ) {
            commands.push({ type: "SKILL", ref: unitRef(unit), operation: "ACTIVATE" });
        }
    }
    return commands;
}

interface DraggingCardState {
    readonly origin: "DECK" | "BOARD";
    readonly planOptions: ReturnType<typeof placementOptions> | null;
    readonly cardRef: Ref<Card>;
    readonly label: string;
    readonly validTiles: readonly TileCoord[];
    readonly hoveredTile: TileCoord | null;
    readonly worldPosition: WorldCoord | null;
}

interface PendingDirectionState {
    readonly cardRef: Ref<Card>;
    readonly picker: DirectionPickerOverlay;
}

function previewDirection(
    direction: FacingDirection | null,
    allowedDirections: readonly FacingDirection[],
): FacingDirection | null {
    return direction !== null && allowedDirections.includes(direction) ? direction : null;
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
    private projection: BattleProjection;
    private scenario: SandboxScenario;
    private readonly onUiChange: (snapshot: UiSnapshot) => void;

    private stage: BoardStage | null = null;
    private renderers: { spine: SpineUnitRenderer; fx: FxRenderer } | null = null;
    private loading: Promise<unknown> | null = null;
    private rafId = 0;
    private lastRevision: number;
    private animationRevision = 0;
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
    private started = false;
    private formation: Formation = [];
    private routes: readonly (readonly TileCoord[])[] = [];
    private groundRoutes: readonly (readonly TileCoord[])[] = [];
    private issue = "";
    private routePreview: readonly TileCoord[] = [];

    constructor(scenario: SandboxScenario, onUiChange: (snapshot: UiSnapshot) => void) {
        this.scenario = scenario;
        this.onUiChange = onUiChange;
        this.runner = new BattleRunner(scenario.createInitialState(), (battle) =>
            this.scenario.options.manual ? [] : manualSkillRequests(battle),
        );
        this.runner.setPaused(true);
        this.projection = new BattleProjection(
            this.runner.currentState(),
            scenario.resolveSpineSkillSlot,
            scenario.presentation,
        );
        this.lastRevision = this.runner.timelineRevision();
        this.prepareBoard(false);
    }

    private prepareBoard(keep: boolean): void {
        const battle = this.currentState();
        const { rows, routes } = this.scenario.plan;
        const paths = new Map<string, readonly TileCoord[]>();
        const ground = new Map<string, readonly TileCoord[]>();
        for (const index of new Set(rows.map((row) => row.routeIndex))) {
            const route = routes[index]!;
            const tiles = routeTiles(battle, route);
            const key = tiles.join(";");
            paths.set(key, tiles);
            if (route.mode === "WALK") {
                ground.set(key, tiles);
            }
        }
        this.routes = [...paths.values()];
        this.groundRoutes = [...ground.values()];
        this.issue = "";
        if (this.scenario.options.manual) {
            this.formation = [];
        } else if (keep) {
            const retained = retainFormation(battle, this.formation);
            this.formation =
                this.formation.length > 0 && retained.length === 0 ? this.arrange() : retained;
        } else {
            this.formation = this.arrange();
        }
    }

    private arrange(): Formation {
        const battle = this.currentState();
        const { columns } = battle.battlefield.map;
        return autoFormation(
            battle,
            this.scenario.plan.squad.map((item) => item.id),
            this.groundRoutes.length ? this.groundRoutes : this.routes,
            this.scenario.options.bossId ? Math.floor(columns / 2) : columns,
        );
    }

    private planning(): boolean {
        return !this.started && !this.scenario.options.manual;
    }

    placements(): Formation {
        return this.formation;
    }

    message(): string {
        return this.issue;
    }

    autoArrange(): void {
        if (this.planning()) {
            this.clearPlacement();
            this.formation = this.arrange();
            this.issue = "";
            this.preload();
            this.emitUi();
        }
    }

    bench(id: string): void {
        if (this.planning()) {
            this.clearPlacement();
            this.formation = this.formation.filter((entry) => entry.id !== id);
            this.issue = "";
            this.preload();
            this.emitUi();
        }
    }

    currentState(): BattleState {
        return this.runner.currentState();
    }

    currentScenario(): SandboxScenario {
        return this.scenario;
    }

    hasStarted(): boolean {
        return this.started;
    }

    isPreloading(): boolean {
        return this.loading !== null;
    }

    private preload(): void {
        if (!this.renderers) {
            return;
        }
        const { squad, entries, additionalUnitIds } = this.scenario.plan;
        const battle = this.currentState();
        const { curr } = this.getSnapshots(battle, battle);
        const units: SpinePreload[] = [...curr.units];
        const skillIds: string[] = [];
        for (const operator of squad) {
            const placement = this.formation.find((entry) => entry.id === operator.id);
            if (!placement && !this.scenario.options.manual) {
                continue;
            }
            units.push(
                placement
                    ? { definitionId: operator.id, deployDirection: placement.direction }
                    : { definitionId: operator.id },
            );
            skillIds.push(operator.skillId);
            for (const definitionId of Object.keys(operator.extraLabels ?? {})) {
                units.push({ definitionId });
            }
        }
        for (const definitionId of new Set([
            ...entries.map((entry) => entry.definition.id),
            ...additionalUnitIds,
        ])) {
            units.push({ definitionId, deployDirection: null });
        }
        const unitIds = [...new Set(units.map((unit) => unit.definitionId))];
        const terrains = [...new Set(curr.map.tiles.map((tile) => tile.terrain))];
        const pending = Promise.allSettled([
            this.renderers.fx.preload({ unitIds, skillIds, terrains }),
            this.renderers.spine.preload(units),
        ]);
        this.loading = pending;
        void pending.then(() => {
            if (this.loading === pending) {
                this.loading = null;
                this.emitUi();
            }
        });
    }

    previewRoute(tiles: readonly TileCoord[]): void {
        this.routePreview = tiles;
    }

    pauseForSetup(): void {
        this.clearPlacement();
        this.runner.setPaused(true);
        this.emitUi();
    }

    readUiSnapshot(): UiSnapshot {
        return selectUiSnapshot(
            this.runner,
            this.scenario,
            this.selectedUnitKey,
            this.draggingCard?.cardRef ?? null,
            this.pendingDirection?.picker.label ?? null,
        );
    }

    mount(container: HTMLElement): () => void {
        const spineRenderer = new SpineUnitRenderer({ resourceBaseUrl: "/__arkbattle-spine/" });
        const fxRenderer = new FxRenderer({
            resourceBaseUrl: "/__arkbattle-fx/",
            ticksPerSecond: TICKS_PER_SECOND,
        });
        this.resetProjection(this.runner.currentState());
        const stage = new BoardStage({
            container,
            handlers: this.buildInteractionHandlers(),
            unitRenderer: spineRenderer,
            effectRenderer: fxRenderer,
        });
        this.stage = stage;
        this.renderers = { spine: spineRenderer, fx: fxRenderer };
        this.preload();
        this.emitUi();

        let lastTime = performance.now();
        let lastUiSync = lastTime;

        const frame = (now: number) => {
            const dt = (now - lastTime) / 1000;
            lastTime = now;

            const anchor = this.runner.currentState();
            const wasPicking = this.pendingDirection !== null;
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
            spineRenderer.setFrame({
                ...this.projection.spineFrame(prevState, alpha),
                revision: this.animationRevision,
            });
            const ref = this.draggingCard?.cardRef ?? this.pendingDirection?.cardRef;
            const definition = ref?.get(currState)?.unitDefinition;
            const formation = this.planning() ? this.formation : [];
            const direction =
                this.pendingDirection?.picker.direction ??
                formation.find((entry) => entry.id === definition?.id)?.direction ??
                "RIGHT";
            stage.render(
                previewScene(
                    scene,
                    currState,
                    formation,
                    this.scenario.resolveLabel,
                    definition ? { definition, direction } : null,
                    this.scenario.presentation,
                ),
                dt,
            );

            const pickerClosed = wasPicking && this.pendingDirection === null;
            if (pickerClosed || (stepped.length > 0 && now - lastUiSync >= 90)) {
                lastUiSync = now;
                this.emitUi();
            }

            this.rafId = window.requestAnimationFrame(frame);
        };

        this.rafId = window.requestAnimationFrame(frame);

        return () => {
            window.cancelAnimationFrame(this.rafId);
            this.loading = null;
            this.renderers = null;
            stage.dispose();
            this.stage = null;
        };
    }

    beginCardDrag(
        card: DeckCardSummary,
        clientX: number,
        clientY: number,
        pointerId: number,
    ): void {
        if (this.startDrag(card, "DECK")) {
            this.stage?.beginExternalDrag(clientX, clientY, pointerId);
        }
    }

    private startDrag(card: DeckCardSummary, origin: DraggingCardState["origin"]): boolean {
        if (!this.planning() && !(this.started && this.scenario.options.manual)) {
            return false;
        }
        const battle = this.currentState();
        const planOptions = this.planning()
            ? placementOptions(battle, this.formation, card.unitDefId)
            : null;
        const validTiles =
            planOptions?.map((entry) => entry.tile) ?? cards.positions(battle, card.ref);
        this.issue = "";
        if (validTiles.length === 0) {
            if (this.planning()) {
                this.issue = "没有可用部署位，请先拖回一名上阵干员";
                this.emitUi();
            }
            return false;
        }

        this.pendingDirection = null;
        this.selectedUnitKey = null;

        this.draggingCard = {
            origin,
            planOptions,
            cardRef: card.ref,
            label: card.label,
            validTiles,
            hoveredTile: null,
            worldPosition: null,
        };
        this.runner.setTimeScale(0.2);
        this.emitUi();
        return true;
    }

    selectUnit(unitKey: string | null): void {
        // Escape can arrive between a drop and the first rendered picker frame.
        if (this.pendingDirection !== null) {
            this.clearPlacement();
        }
        this.selectedUnitKey = unitKey;
        this.emitUi();
    }

    clearSelection(): void {
        this.selectUnit(null);
    }

    private start(): boolean {
        if (this.started) {
            return true;
        }
        this.clearPlacement();
        if (this.planning()) {
            try {
                const initial = deployFormation(this.currentState(), this.formation);
                this.runner.reset(initial);
                this.resetProjection(initial);
            } catch (error) {
                this.issue = error instanceof Error ? error.message : String(error);
                this.emitUi();
                return false;
            }
        }
        this.issue = "";
        this.started = true;
        this.routePreview = [];
        return true;
    }

    togglePause(): void {
        if (!this.start()) {
            return;
        }
        this.runner.togglePaused();
        this.emitUi();
    }

    stepOnce(): void {
        if (!this.start()) {
            return;
        }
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
        this.clearPlacement();
        this.runner.seek(index);
        this.resetProjection(this.runner.currentState());
        this.emitUi();
    }

    private resetProjection(initial: BattleState, scenario = this.scenario): void {
        // The renderer outlives each projection and needs a distinct revision even on a same-tick seek.
        this.animationRevision++;
        this.lastRevision = this.runner.timelineRevision();
        this.presentation.reset();
        this.snapshotCache = null;
        if (scenario === this.scenario) {
            this.projection.reset(initial);
        } else {
            this.projection = new BattleProjection(
                initial,
                scenario.resolveSpineSkillSlot,
                scenario.presentation,
            );
        }
    }

    reset(scenario = this.scenario): void {
        const initial = scenario.createInitialState();
        const keep =
            scenario.plan.map.id === this.scenario.plan.map.id && !this.scenario.options.manual;
        if (keep) {
            const dy = initial.battlefield.map.rows - this.currentState().battlefield.map.rows;
            if (dy !== 0) {
                this.formation = this.formation.map(({ tile: [x, y], ...placement }) => ({
                    ...placement,
                    tile: [x, y + dy],
                }));
            }
        }
        this.hoveredTile = null;
        this.hoveredUnitKey = null;
        this.started = false;
        this.routePreview = [];
        this.selectedUnitKey = null;
        this.clearPlacement();
        this.runner.reset(initial);
        this.runner.setPaused(true);
        this.resetProjection(initial, scenario);
        this.scenario = scenario;
        this.prepareBoard(keep);
        this.preload();
        this.emitUi();
    }

    retreatSelected(): void {
        if (!this.started || !this.scenario.options.manual) {
            return;
        }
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
        if (!this.started || !this.scenario.options.manual) {
            return;
        }
        const selected = this.readUiSnapshot().selectedUnit;
        if (selected === null || !hasAlliedSkill(selected.unit)) {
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

    private clearPlacement(): void {
        this.draggingCard = null;
        this.pendingDirection = null;
        this.stage?.cancelInteraction();
        this.runner.setTimeScale(1);
    }

    private submitPlacement(
        cardRef: Ref<Card>,
        tile: TileCoord,
        direction: FacingDirection | null,
    ): void {
        this.clearPlacement();
        if (this.planning()) {
            const battle = this.currentState();
            const id = cardRef.get(battle)!.unitDefinition.id;
            const proposed = [
                ...this.formation.filter((entry) => entry.id !== id),
                { id, tile, direction },
            ];
            const retained = retainFormation(battle, proposed);
            if (retained.length === proposed.length) {
                this.formation = retained;
                this.issue = "";
                this.preload();
            } else {
                this.issue = "站位冲突，已恢复原布阵";
            }
            this.emitUi();
            return;
        }
        if (!this.started || !this.scenario.options.manual) {
            return;
        }
        this.runner.enqueue({ type: "DEPLOY_UNIT", ref: cardRef, tilePosition: tile, direction });
        if (this.runner.isPaused()) {
            this.stepRunnerOnce();
        }
        this.emitUi();
    }

    private stepRunnerOnce(): void {
        const anchor = this.runner.currentState();
        this.ingestStepped(anchor, [this.runner.stepOnce()]);
    }

    private ingestStepped(anchor: BattleState, stepped: readonly BattleState[]): void {
        const revision = this.runner.timelineRevision();
        if (revision !== this.lastRevision) {
            // Reset at the pre-step anchor, not at the newly produced state:
            // the first tick on the new branch still has real animation cues.
            this.resetProjection(anchor);
            // Clear stale selection whenever the timeline jumps or forks so reused IDs never bind wrongly.
            this.selectedUnitKey = null;
        }

        for (const state of stepped) {
            this.presentation.ingestEvents(this.projection.ingest(state));
            if (this.draggingCard !== null) {
                this.draggingCard = {
                    ...this.draggingCard,
                    validTiles: cards.positions(state, this.draggingCard.cardRef),
                };
            } else if (this.pendingDirection !== null) {
                const { cardRef, picker } = this.pendingDirection;
                const allowedDirections = cards
                    .directions(state, cardRef, picker.tile)
                    .filter((direction) => direction !== null);
                if (allowedDirections.length === 0) {
                    this.clearPlacement();
                    continue;
                }

                const direction = previewDirection(picker.direction, allowedDirections);
                this.pendingDirection = {
                    cardRef,
                    picker: { ...picker, allowedDirections, direction },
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
                : this.projection.snapshot(prevState, this.scenario.resolveLabel);
        const currSnapshot =
            prevState === currState
                ? prevSnapshot
                : this.projection.snapshot(currState, this.scenario.resolveLabel);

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
                hideBody: true,
                side: "ALLY",
                tile: dragging.hoveredTile,
                valid,
                worldPosition: dragging.worldPosition,
            };
        }

        const pending = this.pendingDirection;
        if (pending) {
            dragGhost = {
                label: pending.picker.label,
                tile: pending.picker.tile,
                side: "ALLY",
                valid: true,
                worldPosition: null,
                hideBody: true,
            };
        }

        const selectedKey = this.selectedUnitKey;
        if (selectedKey !== null && dragging === null && pending === null) {
            for (const unit of allUnits(battle)) {
                if (unit.lifecycle !== "ACTIVE" || unitKeyForId(unit.ref.id) !== selectedKey) {
                    continue;
                }

                if (isPresent(unit) && hasDirection(unit)) {
                    // The actual current attack/healing range belongs to the Unit's Range capability.
                    // A device's independent effect area is a preview, not an attack range.
                    const range = hasRange(unit)
                        ? resolveRangeTiles(unit)
                        : this.scenario.effectPreviewsByUnitDefId.get(unit.definition.id);
                    if (range !== undefined) {
                        for (const tile of projectRangeTiles(
                            battle.battlefield.map,
                            unit.occupancy.tile,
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
                        (!hasRange(unit) || unit.range.tiles === unit.definition.range.tiles) &&
                        hasAlliedSkill(unit) &&
                        unit.skill.activation?.lifecycle === "ACTIVE"
                    ) {
                        for (const tile of projectRangeTiles(
                            battle.battlefield.map,
                            unit.occupancy.tile,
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
            debugUnits: this.scenario.options.manual ?? false,
            routes:
                this.started || dragging || pending
                    ? []
                    : this.routePreview.length
                      ? [this.routePreview]
                      : this.routes,
            selectedUnitKey: selectedKey,
            hoveredTile: dragging === null && pending === null ? this.hoveredTile : null,
            hoveredUnitKey: this.hoveredUnitKey,
            dragGhost,
            directionPicker: pending?.picker ?? null,
        };
    }

    private pickDirection(tile: TileCoord | null): void {
        const current = this.draggingCard;
        if (current === null) {
            return;
        }

        const battle = this.runner.currentState();
        const card = current.cardRef.get(battle);
        const directions =
            tile === null
                ? []
                : current.planOptions
                  ? (current.planOptions.find((entry) => sameTile(entry.tile, tile))?.directions ??
                    [])
                  : cards.directions(battle, current.cardRef, tile);
        if (tile === null || card === undefined || directions.length === 0) {
            this.clearPlacement();
            this.emitUi();

            return;
        }

        const allowedDirections = directions.filter((direction) => direction !== null);
        if (allowedDirections.length === 0) {
            this.submitPlacement(current.cardRef, tile, null);

            return;
        }

        const definition = card.unitDefinition;
        const relativeRange = hasRangeDefinition(definition)
            ? definition.range.tiles
            : (this.scenario.effectPreviewsByUnitDefId.get(definition.id) ?? []);
        this.draggingCard = null;
        this.pendingDirection = {
            cardRef: current.cardRef,
            picker: {
                label: current.label,
                tile,
                allowedDirections,
                direction:
                    this.formation.find((item) => item.id === definition.id)?.direction ?? null,
                previewRanges: buildPreviewRanges(battle.battlefield.map, tile, relativeRange),
            },
        };
        this.emitUi();
    }

    private buildInteractionHandlers(): BoardInteractionHandlers {
        const cancelPlacement = () => {
            this.clearPlacement();
            this.emitUi();
        };

        const plannedCard = (key: string) =>
            this.planning() && key.startsWith("plan:")
                ? this.readUiSnapshot().deck.find((card) => "plan:" + card.unitDefId === key)
                : undefined;
        return {
            onUnitDragStart: (key) => {
                const card = plannedCard(key);
                return card ? this.startDrag(card, "BOARD") : false;
            },
            onHoverTile: (tile) => {
                this.hoveredTile = tile;
            },
            onHoverUnit: (unitKey) => {
                this.hoveredUnitKey = unitKey;
            },
            onSelectUnit: (unitKey) => {
                const card = unitKey && plannedCard(unitKey);
                if (card) {
                    const placement = this.formation.find((entry) => entry.id === card.unitDefId);
                    if (placement && this.startDrag(card, "BOARD")) {
                        this.pickDirection(placement.tile);
                    }
                } else {
                    this.selectUnit(unitKey);
                }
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
            onDrop: (tile, _unitKey, client) => {
                if (
                    client &&
                    this.draggingCard?.origin === "BOARD" &&
                    this.planning() &&
                    document.elementFromPoint(client.x, client.y)?.closest(".ark-bottombar")
                ) {
                    const id = this.draggingCard.cardRef.get(this.currentState())?.unitDefinition
                        .id;
                    if (id) {
                        this.bench(id);
                        return;
                    }
                }
                this.pickDirection(tile);
            },
            onDragCancel: cancelPlacement,
            onDirectionHover: (direction) => {
                const pending = this.pendingDirection;
                if (pending === null) {
                    return;
                }

                const { picker } = pending;
                this.pendingDirection = {
                    ...pending,
                    picker: {
                        ...picker,
                        direction: previewDirection(direction, picker.allowedDirections),
                    },
                };
            },
            onDirectionConfirm: (direction) => {
                const pending = this.pendingDirection;
                if (pending === null) {
                    return;
                }
                if (!pending.picker.allowedDirections.includes(direction)) {
                    cancelPlacement();

                    return;
                }

                this.submitPlacement(pending.cardRef, pending.picker.tile, direction);
            },
            onDirectionCancel: cancelPlacement,
        };
    }
}
