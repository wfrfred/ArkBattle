import type {
    BoardInteractionHandlers,
    BoardScene,
    FacingDirection,
    TileCoord,
    WorldCoord,
} from "../scene/index.js";
import type { BoardCamera } from "./camera.js";
import type { BoardSurface } from "./board-mesh.js";
import type { UnitRenderer } from "./unit-renderer.js";

const DRAG_THRESHOLD_PX = 6;
const DIRECTION_DEADZONE_PX = 24;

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
 * direction gestures without holding business selection or battle logic.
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

    private mode: "IDLE" | "POTENTIAL_UNIT_DRAG" | "DRAGGING" = "IDLE";
    private downClientX = 0;
    private downClientY = 0;
    private downUnitKey: string | null = null;
    private downTile: TileCoord | null = null;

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
        this.canvas.addEventListener("contextmenu", this.handleContextMenu);
        window.addEventListener("keydown", this.handleKeyDown);
    }

    setHandlers(handlers: BoardInteractionHandlers): void {
        this.handlers = handlers;
    }

    setScene(scene: BoardScene): void {
        this.latestScene = scene;
    }

    beginExternalDrag(clientX: number, clientY: number): void {
        this.mode = "DRAGGING";
        this.downUnitKey = null;
        this.downTile = null;
        this.emitDragMove(clientX, clientY);
    }

    dispose(): void {
        this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
        window.removeEventListener("pointermove", this.handlePointerMove);
        window.removeEventListener("pointerup", this.handlePointerUp);
        this.canvas.removeEventListener("contextmenu", this.handleContextMenu);
        window.removeEventListener("keydown", this.handleKeyDown);
    }

    private pick(clientX: number, clientY: number): {
        readonly tile: TileCoord | null;
        readonly unitKey: string | null;
        readonly world: WorldCoord | null;
    } {
        const rect = this.canvas.getBoundingClientRect();
        if (
            clientX < rect.left ||
            clientX > rect.right ||
            clientY < rect.top ||
            clientY > rect.bottom
        ) {
            return { tile: null, unitKey: null, world: null };
        }

        const ray = this.camera.rayFromClient(clientX, clientY, rect);
        const unitKey = this.unitRenderer.pickUnit(ray);
        const tile = this.surface.pickTile(ray);
        const world = this.camera.raycastPlane(ray, tile === null ? 0 : this.surface.tileTopHeight(tile));

        return { tile, unitKey, world };
    }

    private computeDirection(clientX: number, clientY: number, tile: TileCoord): FacingDirection | null {
        const rect = this.canvas.getBoundingClientRect();
        const center = this.camera.worldToScreen(
            tile,
            this.surface.tileTopHeight(tile) + 0.08,
            rect.width,
            rect.height,
        );
        const dx = clientX - (rect.left + center.x);
        const dy = clientY - (rect.top + center.y);
        if (Math.hypot(dx, dy) < DIRECTION_DEADZONE_PX) {
            return null;
        }

        if (Math.abs(dx) >= Math.abs(dy)) {
            return dx >= 0 ? "RIGHT" : "LEFT";
        }

        return dy <= 0 ? "UP" : "DOWN";
    }

    private emitDragMove(clientX: number, clientY: number): void {
        const { tile, unitKey, world } = this.pick(clientX, clientY);
        if (world !== null) {
            this.handlers.onDragMove?.(tile, world, unitKey);
        } else {
            this.handlers.onDragMove?.(null, [0, 0], null);
        }
    }

    private readonly handlePointerDown = (event: PointerEvent): void => {
        if (event.button !== 0) {
            return;
        }

        const picker = this.latestScene?.overlay.directionPicker ?? null;
        if (picker !== null) {
            const dir = this.computeDirection(event.clientX, event.clientY, picker.tile);
            if (dir !== null) {
                this.handlers.onDirectionHover?.(dir);
                this.handlers.onDirectionConfirm?.(dir);
            } else {
                this.handlers.onDirectionCancel?.();
            }

            return;
        }

        const { tile, unitKey } = this.pick(event.clientX, event.clientY);
        this.downClientX = event.clientX;
        this.downClientY = event.clientY;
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
        const picker = this.latestScene?.overlay.directionPicker ?? null;
        if (picker !== null) {
            const dir = this.computeDirection(event.clientX, event.clientY, picker.tile);
            if (dir !== this.lastDirection) {
                this.lastDirection = dir;
                this.handlers.onDirectionHover?.(dir);
            }

            return;
        }

        this.lastDirection = null;

        if (this.mode === "POTENTIAL_UNIT_DRAG") {
            const moved = Math.hypot(event.clientX - this.downClientX, event.clientY - this.downClientY);
            if (moved >= DRAG_THRESHOLD_PX && this.downUnitKey !== null) {
                const accepted = this.handlers.onUnitDragStart?.(this.downUnitKey) ?? false;
                if (accepted) {
                    this.mode = "DRAGGING";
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
        if (event.button !== 0) {
            return;
        }

        if (this.mode === "DRAGGING") {
            const { tile, unitKey } = this.pick(event.clientX, event.clientY);
            this.mode = "IDLE";
            this.handlers.onDrop?.(tile, unitKey);

            return;
        }

        const picker = this.latestScene?.overlay.directionPicker ?? null;
        if (picker !== null) {
            return;
        }

        const moved = Math.hypot(event.clientX - this.downClientX, event.clientY - this.downClientY);
        if (moved < DRAG_THRESHOLD_PX) {
            const { tile, unitKey } = this.pick(event.clientX, event.clientY);
            if (unitKey !== null) {
                this.handlers.onSelectUnit?.(unitKey);
            } else if (tile !== null && sameTile(tile, this.downTile)) {
                this.handlers.onSelectUnit?.(null);
                this.handlers.onSelectTile?.(tile);
            }
        }

        this.mode = "IDLE";
        this.downUnitKey = null;
        this.downTile = null;
    };

    private readonly handleContextMenu = (event: MouseEvent): void => {
        if (this.latestScene?.overlay.directionPicker != null || this.mode === "DRAGGING") {
            event.preventDefault();
            this.mode = "IDLE";
            this.handlers.onDirectionCancel?.();
        }
    };

    private readonly handleKeyDown = (event: KeyboardEvent): void => {
        if (event.key === "Escape") {
            if (this.latestScene?.overlay.directionPicker != null) {
                this.handlers.onDirectionCancel?.();
            } else {
                this.handlers.onSelectUnit?.(null);
            }
        }
    };
}
