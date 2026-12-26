import { belongsTo } from "arkbattle/core/unit/capability/classification/index.js";
import { playerDeployment } from "./data.js";
import type { Command, State as BattleState } from "arkbattle/core/battle/index.js";
import * as cards from "arkbattle/core/battle/deployment/deck/card/index.js";
import type { Card } from "arkbattle/core/battle/deployment/deck/card/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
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
    findCard,
    deployFormation,
    placementOptions,
    placementKey,
    planFormation,
    type Placement,
    type Formation,
} from "./formation.js";
import { previewEnemies, previewScene } from "./preview.js";
import type { SandboxSurface } from "./board/surface.js";
import { arrangeBench, benchKey, type Bench, type BenchReturn } from "./bench.js";
import { preparationArea } from "./board/area.js";
import { Landings } from "./board/landings.js";
import { routeTiles } from "./waves.js";

function manualSkillRequests(battle: BattleState): Command[] {
    const account = playerDeployment(battle);
    const commands: Command[] = [];
    for (const unit of allUnits(battle)) {
        if (
            unit.lifecycle === "ACTIVE" &&
            belongsTo(unit, account) &&
            hasDeployable(unit) &&
            hasAlliedSkill(unit) &&
            unit.skill.definition.activation?.trigger === "MANUAL"
        ) {
            commands.push({ type: "SKILL", ref: unitRef(unit), operation: "ACTIVATE" });
        }
    }
    return commands;
}

interface SandboxRenderers {
    readonly unitRenderer?: SpineUnitRenderer;
    readonly effectRenderer?: FxRenderer;
}

interface DraggingCardState {
    readonly moving: Placement | null;
    readonly planOptions: ReturnType<typeof placementOptions> | null;
    readonly cardRef: Ref<Card>;
    readonly label: string;
    readonly validTiles: readonly TileCoord[];
    readonly hoveredTile: TileCoord | null;
    readonly worldPosition: WorldCoord | null;
}

interface PendingDirectionState {
    readonly moving: Placement | null;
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
    private presentation = new BoardPresentation();
    private projection: BattleProjection;
    private scenario: SandboxScenario;
    private readonly onUiChange: (snapshot: UiSnapshot) => void;

    private stage: BoardStage | null = null;
    private renderers: SandboxRenderers = {};
    private loading: Promise<unknown> | null = null;
    private rafId = 0;
    private lastRevision: number;
    private selectedUnitKey: string | null = null;
    private hoveredTile: TileCoord | null = null;
    private hoveredUnitKey: string | null = null;
    private draggingCard: DraggingCardState | null = null;
    private pendingDirection: PendingDirectionState | null = null;
    private started = false;
    private layout: ReturnType<typeof planFormation> | null = null;
    private reserves: Bench = [];
    private landings = new Landings();
    private enemies: ReturnType<typeof previewEnemies> = [];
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
        this.projection = this.createProjection(this.runner.currentState(), scenario);
        this.lastRevision = this.runner.timelineRevision();
        this.prepareBoard(null);
        if (this.planning()) {
            this.refreshBench(this.readUiSnapshot().deck);
        }
    }

    private createProjection(initial: BattleState, scenario: SandboxScenario): BattleProjection {
        return new BattleProjection(initial, this.presentation, {
            content: scenario.presentation,
            resolveLabel: scenario.resolveLabel,
            resolveSkillSlot: scenario.resolveSkillSlot,
            resolveEffects: (id) => this.renderers.effectRenderer?.resolveEffects(id),
            resolveAnimation: (id, direction, slot) =>
                this.renderers.unitRenderer?.resolveAnimation(id, direction, slot),
        });
    }

    private prepareBoard(previous: Formation | null): void {
        const battle = this.currentState();
        this.enemies = this.planning() ? previewEnemies(this.scenario) : [];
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
        if (this.scenario.options.manual) {
            this.layout = null;
            this.reserves = [];
        } else if (previous) {
            const account = playerDeployment(battle);
            const rebound = previous.flatMap((placement) => {
                const card = findCard(battle, account, placement.id);
                return card ? [{ ...placement, cardRef: cards.ref(card) }] : [];
            });
            const layout = planFormation(battle, account, rebound);
            this.layout =
                previous.length > 0 && layout.placements.length === 0 ? this.arrange() : layout;
        } else {
            this.layout = this.arrange();
            this.reserves = [];
        }
    }

    private arrange() {
        const battle = this.currentState();
        const { columns } = battle.battlefield.map;
        return autoFormation(
            battle,
            playerDeployment(battle),
            this.scenario.plan.squad.map((item) => item.id),
            this.groundRoutes.length ? this.groundRoutes : this.routes,
            this.scenario.options.bossId ? Math.floor(columns / 2) : columns,
        );
    }

    private planning(): boolean {
        return !this.started && !this.scenario.options.manual;
    }

    placements(): Formation {
        return this.layout?.placements ?? [];
    }

    benchCards(): Bench {
        return this.planning() ? this.reserves : [];
    }

    private refreshBench(deck: UiSnapshot["deck"], returning?: BenchReturn): void {
        this.reserves = arrangeBench(
            this.currentState(),
            deck,
            this.placements(),
            preparationArea(this.scenario.plan).hand.length,
            this.reserves,
            returning,
        );
    }

    private layoutChanged(returning?: BenchReturn): void {
        this.issue = "";
        const view = this.readUiSnapshot();
        if (this.planning()) {
            this.refreshBench(view.deck, returning);
        }
        this.preload();
        this.onUiChange(view);
    }

    message(): string {
        return this.issue;
    }

    autoArrange(): void {
        if (this.planning()) {
            this.clearPlacement();
            this.layout = this.arrange();
            this.layoutChanged();
        }
    }

    bench(id: string): void {
        const placement = this.placements().find((entry) => entry.id === id);
        if (this.planning() && placement) {
            this.removePlacement(placement);
        }
    }

    private removePlacement(placement: Placement, index?: number): void {
        this.clearPlacement();
        const battle = this.currentState();
        const remaining = this.placements().filter((entry) => entry !== placement);
        this.layout = planFormation(battle, playerDeployment(battle), remaining);
        this.layoutChanged(index === undefined ? undefined : { placement, index });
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
        const { unitRenderer, effectRenderer } = this.renderers;
        if (!unitRenderer && !effectRenderer) {
            return;
        }
        const { squad, entries, additionalUnitIds } = this.scenario.plan;
        const { snapshot } = this.presentation;
        const units: SpinePreload[] = [...snapshot.units];
        const equippedSkills = new Map<string, string>();
        for (const operator of squad) {
            const placement = this.placements().find((entry) => entry.id === operator.id);
            units.push(
                placement
                    ? { definitionId: operator.id, deployDirection: placement.direction }
                    : { definitionId: operator.id },
            );
            equippedSkills.set(operator.id, operator.skillId);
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
        const terrains = [...new Set(snapshot.map.tiles.map((tile) => tile.terrain))];
        const pending = Promise.allSettled([
            effectRenderer?.preload({ unitIds, equippedSkills, terrains }),
            unitRenderer?.preload(units),
        ]);
        if (unitRenderer && this.planning()) {
            this.landings.sync(
                squad,
                this.placements(),
                unitRenderer.resolveAnimation.bind(unitRenderer),
            );
        }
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
            this.draggingCard?.cardRef ?? this.pendingDirection?.cardRef ?? null,
            this.pendingDirection?.picker.label ?? null,
            this.planning() ? this.layout?.state : undefined,
        );
    }

    project(tile: TileCoord) {
        if (!this.stage) {
            return undefined;
        }
        const point = this.stage.projectWorldToScreen(tile, 0);
        // Keep both samples on the same tile even at a change in elevation.
        const quarter = this.stage.projectWorldToScreen([tile[0] + 0.25, tile[1]], 0);
        return { ...point, width: (quarter.x - point.x) * 4 };
    }

    mount(
        container: HTMLElement,
        {
            spine = true,
            fx = true,
            surface,
        }: { spine?: boolean; fx?: boolean; surface?: SandboxSurface } = {},
    ): () => void {
        const renderers = {
            ...(spine && {
                unitRenderer: new SpineUnitRenderer({
                    resourceBaseUrl: "/__arkbattle-spine/",
                    ...(surface && { deviceUrl: surface.url }),
                }),
            }),
            ...(fx && {
                effectRenderer: new FxRenderer({ resourceBaseUrl: "/__arkbattle-fx/" }),
            }),
        };
        const stage = new BoardStage({
            container,
            handlers: {
                ...this.buildInteractionHandlers(),
                onPan: ([dx]) => {
                    if (this.planning()) {
                        surface?.pan(dx);
                    }
                },
            },
            ...(surface && { surface }),
            ...renderers,
        });
        return this.attachStage(stage, renderers);
    }

    private attachStage(stage: BoardStage, renderers: SandboxRenderers): () => void {
        this.stage = stage;
        this.renderers = renderers;
        this.preload();
        this.resetProjection(this.currentState());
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

            const currState = this.runner.currentState();
            const scene = this.presentation.frame(alpha, this.buildOverlay(currState));
            const drag = this.draggingCard ?? this.pendingDirection;
            const definition = drag?.cardRef.get(currState)?.unitDefinition;
            const formation = this.planning() ? this.placements() : [];
            const direction =
                this.pendingDirection?.picker.direction ?? drag?.moving?.direction ?? "RIGHT";
            stage.render(
                previewScene(
                    scene,
                    currState,
                    formation,
                    this.scenario.resolveLabel,
                    definition ? { definition, direction, moving: drag.moving } : null,
                    this.scenario.presentation,
                    this.planning()
                        ? {
                              tiles: preparationArea(this.scenario.plan).hand,
                              enemies: this.enemies,
                              cards: this.reserves,
                              clip: (key) => this.landings.sample(key, now),
                              dragging: drag && !drag.moving ? drag.cardRef : null,
                          }
                        : undefined,
                ),
            );
            this.presentation.acknowledge(scene);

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
            this.renderers = {};
            this.landings = new Landings();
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
        const moving =
            this.planning() && card.ref.get(this.currentState())?.owner === null
                ? (this.placements().find((entry) => entry.cardRef === card.ref) ?? null)
                : null;
        if (this.startDrag(card.ref, moving)) {
            this.stage?.beginExternalDrag(clientX, clientY, pointerId);
        }
    }

    private startDrag(cardRef: Ref<Card>, moving: Placement | null): boolean {
        if (!this.planning() && !(this.started && this.scenario.options.manual)) {
            return false;
        }
        const battle = this.currentState();
        const account = playerDeployment(battle);
        const card = cardRef.get(battle);
        if (card?.deployment !== account) {
            return false;
        }
        const planOptions = this.planning()
            ? placementOptions(battle, account, this.placements(), cardRef, moving)
            : null;
        const validTiles =
            planOptions?.map((entry) => entry.tile) ?? cards.positions(battle, cardRef);
        this.issue = "";
        if (validTiles.length === 0 && !this.benchCards().some((entry) => entry?.ref === cardRef)) {
            if (this.planning()) {
                this.issue = "当前布阵没有可用落点";
                this.emitUi();
            }
            return false;
        }

        this.pendingDirection = null;
        this.selectedUnitKey = null;

        this.draggingCard = {
            moving,
            planOptions,
            cardRef,
            label: this.scenario.resolveLabel(card.unitDefinition.id),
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
                const battle = this.currentState();
                const initial = deployFormation(
                    battle,
                    playerDeployment(battle),
                    this.placements(),
                );
                this.runner.reset(initial);
                this.lastRevision = this.runner.timelineRevision();
                this.projection.ingest(initial);
                this.landings = new Landings();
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
        this.lastRevision = this.runner.timelineRevision();
        if (scenario === this.scenario) {
            this.projection.reset(initial);
        } else {
            // Pending model lookups on the old projection may still resolve after a scene change.
            this.presentation = new BoardPresentation();
            this.projection = this.createProjection(initial, scenario);
        }
    }

    reset(scenario = this.scenario, layout: "KEEP" | "AUTO" = "KEEP"): void {
        const initial = scenario.createInitialState();
        const keep =
            layout === "KEEP" &&
            scenario.plan.map.id === this.scenario.plan.map.id &&
            !this.scenario.options.manual;
        let previous = keep ? this.placements() : null;
        if (!keep) {
            this.landings = new Landings();
        }
        if (previous) {
            const dy = initial.battlefield.map.rows - this.currentState().battlefield.map.rows;
            if (dy !== 0) {
                previous = previous.map(({ tile: [x, y], ...placement }) => ({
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
        this.prepareBoard(previous);
        this.layoutChanged();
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
        if (selected === null || !selected.skill || !hasAlliedSkill(selected.unit)) {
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
        moving: Placement | null,
    ): void {
        this.clearPlacement();
        if (this.planning()) {
            const battle = this.currentState();
            const id = cardRef.get(battle)!.unitDefinition.id;
            const placement = { id, cardRef, tile, direction };
            const others = this.placements().filter((entry) => entry !== moving);
            const layout = planFormation(battle, playerDeployment(battle), [...others, placement]);
            const compatible = others.every(
                (entry) =>
                    layout.placements.includes(entry) ||
                    entry.cardRef.get(battle)?.owner?.reference === cardRef,
            );
            if (layout.placements.includes(placement) && compatible) {
                this.layout = layout;
                this.layoutChanged();
            } else {
                this.issue = "站位冲突，已恢复原布阵";
                this.emitUi();
            }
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
            // The first step on the new branch must still be ingested in full.
            this.resetProjection(anchor);
            // Clear stale selection whenever the timeline jumps or forks so reused IDs never bind wrongly.
            this.selectedUnitKey = null;
        }

        for (const state of stepped) {
            this.projection.ingest(state);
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
                    ...this.pendingDirection,
                    picker: { ...picker, allowedDirections, direction },
                };
            }
        }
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
                (dragging.validTiles.some((t) => sameTile(t, dragging.hoveredTile)) ||
                    this.handIndex(dragging.hoveredTile) >= 0);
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
                !this.started && !dragging && !pending && this.routePreview.length
                    ? [this.routePreview]
                    : [],
            selectedUnitKey: selectedKey,
            hoveredTile: dragging === null && pending === null ? this.hoveredTile : null,
            hoveredUnitKey: this.hoveredUnitKey,
            dragGhost,
            directionPicker: pending?.picker ?? null,
        };
    }

    private handIndex(tile: TileCoord): number {
        return this.planning()
            ? preparationArea(this.scenario.plan).hand.findIndex((entry) => sameTile(entry, tile))
            : -1;
    }

    private dropOnBench(drag: DraggingCardState, index: number): void {
        if (drag.moving) {
            this.removePlacement(drag.moving, index);
            return;
        }
        this.clearPlacement();
        const source = this.reserves.findIndex((entry) => entry?.ref === drag.cardRef);
        if (source >= 0) {
            const slots = [...this.reserves];
            [slots[source], slots[index]] = [slots[index]!, slots[source]!];
            this.reserves = slots;
        }
        this.emitUi();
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
            this.submitPlacement(current.cardRef, tile, null, current.moving);

            return;
        }

        const definition = card.unitDefinition;
        const relativeRange = hasRangeDefinition(definition)
            ? definition.range.tiles
            : (this.scenario.effectPreviewsByUnitDefId.get(definition.id) ?? []);
        this.draggingCard = null;
        this.pendingDirection = {
            moving: current.moving,
            cardRef: current.cardRef,
            picker: {
                label: current.label,
                tile,
                allowedDirections,
                direction: current.moving?.direction ?? null,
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

        const findPlacement = (key: string) =>
            this.planning()
                ? this.placements().find((entry) => placementKey(entry) === key)
                : undefined;
        return {
            onUnitDragStart: (key) => {
                const placement = findPlacement(key);
                if (placement) {
                    return this.startDrag(placement.cardRef, placement);
                }
                const card = this.benchCards().find(
                    (entry, index) => entry && benchKey(entry, index) === key,
                );
                return card ? this.startDrag(card.ref, null) : false;
            },
            onHoverTile: (tile) => {
                this.hoveredTile = tile;
            },
            onHoverUnit: (unitKey) => {
                this.hoveredUnitKey = unitKey;
            },
            onSelectUnit: (unitKey) => {
                const placement = unitKey && findPlacement(unitKey);
                if (placement) {
                    if (this.startDrag(placement.cardRef, placement)) {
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
            onDrop: (tile) => {
                if (tile && this.draggingCard) {
                    const index = this.handIndex(tile);
                    if (index >= 0) {
                        this.dropOnBench(this.draggingCard, index);
                        return;
                    }
                    const { equipment } = preparationArea(this.scenario.plan);
                    if (tile[0] < 0 || tile[1] < 0 || equipment.some((t) => sameTile(t, tile))) {
                        cancelPlacement();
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

                this.submitPlacement(
                    pending.cardRef,
                    pending.picker.tile,
                    direction,
                    pending.moving,
                );
            },
            onDirectionCancel: cancelPlacement,
        };
    }
}
