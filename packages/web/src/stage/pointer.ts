import type {
    BoardInteractionHandlers,
    BoardScene,
    DirectionPickerOverlay,
    FacingDirection,
    TileCoord,
    WorldCoord,
} from "../scene/index.js";
import type { BoardCamera } from "./camera.js";
import type { BoardSurface } from "./board-mesh.js";
import { PICKER_ARM_OFFSET, PICKER_Y_OFFSET, supportLiftAt, supportTileKeys } from "./space.js";
import type { UnitRenderer } from "./unit-renderer.js";

const DRAG_THRESHOLD_PX = 6;
const PAN_TILES_PER_SECOND = 9;

function edgeSpeed(position: number, size: number): number {
    const edge = Math.min(size * 0.06, 64);
    if (position < 0 || position > size || edge === 0) {
        return 0;
    }
    return Math.max(0, 1 - (size - position) / edge) - Math.max(0, 1 - position / edge);
}

const CARDINAL_DIRECTIONS: readonly FacingDirection[] = ["UP", "RIGHT", "DOWN", "LEFT"];

export interface ProjectedDirectionWheel {
    readonly center: { readonly x: number; readonly y: number };
    readonly arrows: Readonly<Record<FacingDirection, { readonly x: number; readonly y: number }>>;
}

export interface DirectionHitResult {
    readonly direction: FacingDirection | null;
    readonly insideWheel: boolean;
}

/**
 * Resolves a pointer screen coordinate against the 3D-projected direction wheel.
 * Adapts both arrow hit zones and center cancel deadzone to actual projected pixel
 * dimensions so visible arrows remain clickable even on narrow mobile viewports.
 */
export function resolveDirectionFromProjection(
    pointX: number,
    pointY: number,
    wheel: ProjectedDirectionWheel,
): DirectionHitResult {
    const dx = pointX - wheel.center.x;
    const dy = pointY - wheel.center.y;
    const distToCenter = Math.hypot(dx, dy);

    let minArrowDist = Infinity;
    let maxArrowDist = 0;
    let directArrow: FacingDirection | null = null;
    let directArrowDist = Infinity;

    for (const dir of CARDINAL_DIRECTIONS) {
        const arrow = wheel.arrows[dir];
        const arrowFromCenter = Math.hypot(arrow.x - wheel.center.x, arrow.y - wheel.center.y);
        if (arrowFromCenter < minArrowDist) {
            minArrowDist = arrowFromCenter;
        }
        if (arrowFromCenter > maxArrowDist) {
            maxArrowDist = arrowFromCenter;
        }

        const distToArrow = Math.hypot(pointX - arrow.x, pointY - arrow.y);
        const arrowHitRadius = Math.max(10, arrowFromCenter * 0.45);
        if (
            distToArrow <= arrowHitRadius &&
            distToArrow < distToCenter &&
            distToArrow < directArrowDist
        ) {
            directArrow = dir;
            directArrowDist = distToArrow;
        }
    }

    const outerWheelRadius = Math.max(44, maxArrowDist * 2.1);
    const insideWheel = directArrow !== null || distToCenter <= outerWheelRadius;

    if (directArrow !== null) {
        return { direction: directArrow, insideWheel: true };
    }

    const deadzone = Math.min(20, Math.max(6, minArrowDist * 0.45));
    if (distToCenter < deadzone) {
        return { direction: null, insideWheel: true };
    }

    let bestDir: FacingDirection = "RIGHT";
    let bestDot = -Infinity;

    for (const dir of CARDINAL_DIRECTIONS) {
        const arrow = wheel.arrows[dir];
        const vx = arrow.x - wheel.center.x;
        const vy = arrow.y - wheel.center.y;
        const len = Math.hypot(vx, vy);
        if (len < 1e-4) {
            continue;
        }

        const dot = (dx * vx + dy * vy) / len;
        if (dot > bestDot) {
            bestDot = dot;
            bestDir = dir;
        }
    }

    return { direction: bestDir, insideWheel };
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
 * Pure geometric interaction controller for BoardStage.
 * Converts pointer events into spatial hover, click, drag/drop, and 4-way
 * Arknights-style press-drag-release direction gestures without holding
 * business selection or battle logic.
 */
export class PointerController {
    private readonly canvas: HTMLCanvasElement;
    private readonly camera: BoardCamera;
    private readonly surface: BoardSurface;
    private readonly unitRenderer: UnitRenderer;
    private handlers: BoardInteractionHandlers;
    private latestScene: BoardScene | null = null;

    private lastHoveredTile: TileCoord | null = null;
    private lastHoveredUnit: string | null = null;
    private lastDirection: FacingDirection | null = null;

    private mode: "IDLE" | "POTENTIAL_UNIT_DRAG" | "DRAGGING" | "PICKING_DIRECTION" | "PANNING" =
        "IDLE";
    private activePointerId: number | null = null;
    private clientX = 0;
    private clientY = 0;
    private lastPanTime = 0;
    private downUnitKey: string | null = null;
    private downTile: TileCoord | null = null;
    private pickerPressedOutside = false;

    constructor(
        canvas: HTMLCanvasElement,
        camera: BoardCamera,
        surface: BoardSurface,
        unitRenderer: UnitRenderer,
        handlers: BoardInteractionHandlers,
    ) {
        this.canvas = canvas;
        this.camera = camera;
        this.surface = surface;
        this.unitRenderer = unitRenderer;
        this.handlers = handlers;

        this.canvas.addEventListener("pointerdown", this.handlePointerDown);
        window.addEventListener("pointermove", this.handlePointerMove);
        window.addEventListener("pointerup", this.handlePointerUp);
        window.addEventListener("pointercancel", this.handlePointerCancel);
        this.canvas.addEventListener("contextmenu", this.handleContextMenu);
        window.addEventListener("keydown", this.handleKeyDown);
    }

    setHandlers(handlers: BoardInteractionHandlers): void {
        this.handlers = handlers;
    }

    setScene(scene: BoardScene): void {
        this.latestScene = scene;
        const picker = scene.overlay.directionPicker;
        if (picker === null && this.mode === "PICKING_DIRECTION") {
            this.cancel();
        }
        this.lastDirection = picker?.direction ?? null;
    }

    beginExternalDrag(clientX: number, clientY: number, pointerId?: number): void {
        this.mode = "DRAGGING";
        this.lastPanTime = performance.now();
        this.activePointerId = pointerId ?? null;
        this.downUnitKey = null;
        this.downTile = null;
        this.pickerPressedOutside = false;
        this.emitDragMove(clientX, clientY);
    }

    panDuringDrag(): void {
        if (this.mode !== "DRAGGING" || !this.handlers.onPan) {
            return;
        }
        const now = performance.now();
        const elapsed = Math.min(0.08, (now - this.lastPanTime) / 1000);
        this.lastPanTime = now;
        const rect = this.canvas.getBoundingClientRect();
        const dx = edgeSpeed(this.clientX - rect.left, rect.width);
        const dy = edgeSpeed(this.clientY - rect.top, rect.height);
        if (dx || dy) {
            const distance = elapsed * PAN_TILES_PER_SECOND;
            this.handlers.onPan([dx * distance, -dy * distance]);
        }
    }

    refreshDrag(): void {
        if (this.mode === "DRAGGING") {
            this.emitDragMove(this.clientX, this.clientY);
        }
    }

    cancel(): void {
        this.mode = "IDLE";
        this.activePointerId = null;
        this.downUnitKey = null;
        this.downTile = null;
        this.lastDirection = null;
        this.pickerPressedOutside = false;
    }

    dispose(): void {
        this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
        window.removeEventListener("pointermove", this.handlePointerMove);
        window.removeEventListener("pointerup", this.handlePointerUp);
        window.removeEventListener("pointercancel", this.handlePointerCancel);
        this.canvas.removeEventListener("contextmenu", this.handleContextMenu);
        window.removeEventListener("keydown", this.handleKeyDown);
    }

    private pick(
        clientX: number,
        clientY: number,
    ): {
        readonly tile: TileCoord | null;
        readonly unitKey: string | null;
        readonly world: WorldCoord | null;
    } {
        const rect = this.canvas.getBoundingClientRect();
        if (
            clientX < rect.left ||
            clientX >= rect.right ||
            clientY < rect.top ||
            clientY >= rect.bottom ||
            (typeof document !== "undefined" &&
                this.canvas.ownerDocument.elementFromPoint(clientX, clientY) !== this.canvas)
        ) {
            return { tile: null, unitKey: null, world: null };
        }

        const ray = this.camera.rayFromClient(clientX, clientY, rect);
        const unitKey = this.unitRenderer.pickUnit(ray);
        const tile = this.surface.pickTile(ray);
        const world = this.camera.raycastPlane(
            ray,
            tile === null ? 0 : this.surface.tileTopHeight(tile),
        );

        return { tile, unitKey, world };
    }

    private projectDirectionWheel(tile: TileCoord): ProjectedDirectionWheel {
        const rect = this.canvas.getBoundingClientRect();
        const supports = supportTileKeys(this.latestScene?.units ?? []);
        const y =
            this.surface.tileTopHeight(tile) + supportLiftAt(tile, supports) + PICKER_Y_OFFSET;
        const project = (world: WorldCoord) => {
            const p = this.camera.worldToScreen(world, y, rect.width, rect.height);

            return { x: rect.left + p.x, y: rect.top + p.y };
        };

        return {
            center: project([tile[0], tile[1]]),
            arrows: {
                UP: project([tile[0], tile[1] + PICKER_ARM_OFFSET]),
                RIGHT: project([tile[0] + PICKER_ARM_OFFSET, tile[1]]),
                DOWN: project([tile[0], tile[1] - PICKER_ARM_OFFSET]),
                LEFT: project([tile[0] - PICKER_ARM_OFFSET, tile[1]]),
            },
        };
    }

    private resolveDirection(
        clientX: number,
        clientY: number,
        picker: DirectionPickerOverlay,
    ): DirectionHitResult {
        // Keep unavailable sectors empty instead of snapping to the nearest legal arrow.
        const hit = resolveDirectionFromProjection(
            clientX,
            clientY,
            this.projectDirectionWheel(picker.tile),
        );
        if (hit.direction !== null && !picker.allowedDirections.includes(hit.direction)) {
            return { direction: null, insideWheel: hit.insideWheel };
        }

        return hit;
    }

    private emitDragMove(clientX: number, clientY: number): void {
        this.clientX = clientX;
        this.clientY = clientY;
        const { tile, unitKey, world } = this.pick(clientX, clientY);
        if (world !== null) {
            this.handlers.onDragMove?.(tile, world, unitKey);
        } else {
            this.handlers.onDragMove?.(null, null, null);
        }
    }

    private readonly handlePointerDown = (event: PointerEvent): void => {
        if (event.button !== 0 || this.activePointerId !== null) {
            return;
        }

        const picker = this.latestScene?.overlay.directionPicker ?? null;
        if (picker !== null) {
            this.mode = "PICKING_DIRECTION";
            this.activePointerId = event.pointerId;
            this.clientX = event.clientX;
            this.clientY = event.clientY;

            const hit = this.resolveDirection(event.clientX, event.clientY, picker);
            this.pickerPressedOutside = !hit.insideWheel;

            const previewDir = this.pickerPressedOutside ? null : hit.direction;
            this.lastDirection = previewDir;
            this.handlers.onDirectionHover?.(previewDir);

            return;
        }

        const { tile, unitKey } = this.pick(event.clientX, event.clientY);
        this.activePointerId = event.pointerId;
        this.clientX = event.clientX;
        this.clientY = event.clientY;
        this.downUnitKey = unitKey;
        this.downTile = tile;

        if (unitKey !== null) {
            const unit = this.latestScene?.units.find((u) => u.key === unitKey);
            if (unit?.draggable) {
                this.mode = "POTENTIAL_UNIT_DRAG";

                return;
            }
        }

        this.mode = "IDLE";
    };

    private readonly handlePointerMove = (event: PointerEvent): void => {
        if (this.activePointerId !== null && event.pointerId !== this.activePointerId) {
            return;
        }

        const picker = this.latestScene?.overlay.directionPicker ?? null;
        if (picker !== null) {
            if (this.mode === "PICKING_DIRECTION") {
                const moved = Math.hypot(
                    event.clientX - this.clientX,
                    event.clientY - this.clientY,
                );
                if (this.pickerPressedOutside && moved < DRAG_THRESHOLD_PX) {
                    return;
                }

                this.pickerPressedOutside = false;
                const hit = this.resolveDirection(event.clientX, event.clientY, picker);
                if (hit.direction !== this.lastDirection) {
                    this.lastDirection = hit.direction;
                    this.handlers.onDirectionHover?.(hit.direction);
                }

                return;
            }

            // Desktop hover preview while wheel is open (no confirmation until release).
            if (event.pointerType === "mouse") {
                const hit = this.resolveDirection(event.clientX, event.clientY, picker);
                const hoverDir = hit.insideWheel ? hit.direction : null;
                if (hoverDir !== this.lastDirection) {
                    this.lastDirection = hoverDir;
                    this.handlers.onDirectionHover?.(hoverDir);
                }
            }

            return;
        }

        this.lastDirection = null;

        if (this.mode === "POTENTIAL_UNIT_DRAG") {
            const moved = Math.hypot(event.clientX - this.clientX, event.clientY - this.clientY);
            if (moved >= DRAG_THRESHOLD_PX && this.downUnitKey !== null) {
                const accepted = this.handlers.onUnitDragStart?.(this.downUnitKey) ?? false;
                if (accepted) {
                    this.mode = "DRAGGING";
                    this.lastPanTime = performance.now();
                    this.emitDragMove(event.clientX, event.clientY);

                    return;
                }

                this.mode = "IDLE";
            }

            return;
        }

        if (this.mode === "DRAGGING") {
            this.emitDragMove(event.clientX, event.clientY);

            return;
        }

        if (this.activePointerId !== null && this.handlers.onPan) {
            const dx = event.clientX - this.clientX;
            const dy = event.clientY - this.clientY;
            if (this.mode !== "PANNING" && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) {
                return;
            }
            this.mode = "PANNING";
            const rect = this.canvas.getBoundingClientRect();
            const ground = (x: number, y: number) =>
                this.camera.raycastPlane(this.camera.rayFromClient(x, y, rect));
            const from = ground(this.clientX, this.clientY);
            const to = ground(event.clientX, event.clientY);
            this.clientX = event.clientX;
            this.clientY = event.clientY;
            if (from && to) {
                this.handlers.onPan([from[0] - to[0], from[1] - to[1]]);
            }
            return;
        }

        const { tile, unitKey } = this.pick(event.clientX, event.clientY);
        if (!sameTile(tile, this.lastHoveredTile)) {
            this.lastHoveredTile = tile;
            this.handlers.onHoverTile?.(tile);
        }
        if (unitKey !== this.lastHoveredUnit) {
            this.lastHoveredUnit = unitKey;
            this.handlers.onHoverUnit?.(unitKey);
        }
    };

    private readonly handlePointerUp = (event: PointerEvent): void => {
        if (event.button !== 0 || (this.mode === "IDLE" && this.activePointerId === null)) {
            return;
        }
        if (this.activePointerId !== null && event.pointerId !== this.activePointerId) {
            return;
        }

        const mode = this.mode;
        const pressedOutside = this.pickerPressedOutside;
        this.mode = "IDLE";
        this.activePointerId = null;
        this.pickerPressedOutside = false;

        if (mode === "PANNING") {
            return;
        }
        if (mode === "DRAGGING") {
            const { tile, unitKey } = this.pick(event.clientX, event.clientY);
            this.handlers.onDrop?.(tile, unitKey, { x: event.clientX, y: event.clientY });

            return;
        }

        const picker = this.latestScene?.overlay.directionPicker ?? null;
        if (mode === "PICKING_DIRECTION" && picker !== null) {
            if (pressedOutside) {
                this.lastDirection = null;
                this.handlers.onDirectionCancel?.();

                return;
            }

            const hit = this.resolveDirection(event.clientX, event.clientY, picker);
            this.lastDirection = null;
            if (hit.direction !== null) {
                this.handlers.onDirectionHover?.(hit.direction);
                this.handlers.onDirectionConfirm?.(hit.direction);
            } else {
                this.handlers.onDirectionCancel?.();
            }

            return;
        }

        if (picker !== null) {
            return;
        }

        const moved = Math.hypot(event.clientX - this.clientX, event.clientY - this.clientY);
        if (moved < DRAG_THRESHOLD_PX) {
            const { tile, unitKey } = this.pick(event.clientX, event.clientY);
            if (unitKey !== null) {
                this.handlers.onSelectUnit?.(unitKey);
            } else if (tile !== null && sameTile(tile, this.downTile)) {
                this.handlers.onSelectUnit?.(null);
                this.handlers.onSelectTile?.(tile);
            }
        }

        this.downUnitKey = null;
        this.downTile = null;
    };

    private readonly handlePointerCancel = (event: PointerEvent): void => {
        if (this.activePointerId !== null && event.pointerId !== this.activePointerId) {
            return;
        }

        const previousMode = this.mode;
        this.cancel();

        if (previousMode === "DRAGGING" || previousMode === "POTENTIAL_UNIT_DRAG") {
            this.handlers.onDragCancel?.();
        } else if (previousMode === "PICKING_DIRECTION") {
            this.handlers.onDirectionCancel?.();
        }
    };

    private readonly handleContextMenu = (event: MouseEvent): void => {
        if (this.latestScene?.overlay.directionPicker != null || this.mode === "DRAGGING") {
            event.preventDefault();
            const wasDragging = this.mode === "DRAGGING";
            this.cancel();
            if (wasDragging) {
                this.handlers.onDragCancel?.();
            } else {
                this.handlers.onDirectionCancel?.();
            }
        }
    };

    private readonly handleKeyDown = (event: KeyboardEvent): void => {
        if (event.key === "Escape") {
            if (this.mode === "DRAGGING") {
                this.cancel();
                this.handlers.onDragCancel?.();
            } else if (this.latestScene?.overlay.directionPicker != null) {
                this.cancel();
                this.handlers.onDirectionCancel?.();
            } else {
                this.handlers.onSelectUnit?.(null);
            }
        }
    };
}
