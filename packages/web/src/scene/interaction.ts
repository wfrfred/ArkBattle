import type { BoardMapView, FacingDirection, TileCoord, WorldCoord } from "./board.js";
import type {
    FloatingEventView,
    EffectAttachment,
    EffectBurst,
    ProjectileSnapshot,
    ProjectileView,
    UnitSide,
    UnitSnapshot,
    UnitView,
} from "./entity.js";
import type { BoardOverlay } from "./overlay.js";

/** Pure per-tick snapshot produced by projection/ (no interpolation or cosmetic state). */
export interface BoardSnapshot {
    readonly tick: number;
    readonly map: BoardMapView;
    readonly units: readonly UnitSnapshot[];
    readonly projectiles: readonly ProjectileSnapshot[];
}

/** Fully interpolated frame data rendered by stage/. */
export interface BoardScene {
    /** Changes on seek, reset or timeline fork, even when the tick is unchanged. */
    readonly revision: number;
    readonly timeSeconds: number;
    readonly tick: number;
    readonly alpha: number;
    readonly map: BoardMapView;
    readonly units: readonly UnitView[];
    readonly projectiles: readonly ProjectileView[];
    readonly floatingEvents: readonly FloatingEventView[];
    readonly departures?: readonly UnitView[];
    readonly attachments?: readonly EffectAttachment[];
    readonly bursts?: readonly EffectBurst[];
    readonly stoppedBursts?: readonly number[];
    readonly overlay: BoardOverlay;
}

export interface ExternalDragSpec {
    readonly id: string;
    readonly label: string;
    readonly side: UnitSide;
}

export interface BoardInteractionHandlers {
    readonly onHoverTile?: (tile: TileCoord | null) => void;
    readonly onHoverUnit?: (unitKey: string | null) => void;
    readonly onSelectUnit?: (unitKey: string | null) => void;
    readonly onSelectTile?: (tile: TileCoord) => void;
    readonly onPan?: (delta: WorldCoord) => void;
    readonly onUnitDragStart?: (unitKey: string) => boolean;
    readonly onDragMove?: (
        tile: TileCoord | null,
        world: WorldCoord | null,
        hoveredUnitKey: string | null,
    ) => void;
    readonly onDrop?: (
        tile: TileCoord | null,
        hoveredUnitKey: string | null,
        client?: { x: number; y: number },
    ) => void;
    readonly onDragCancel?: () => void;
    readonly onDirectionHover?: (direction: FacingDirection | null) => void;
    readonly onDirectionConfirm?: (direction: FacingDirection) => void;
    readonly onDirectionCancel?: () => void;
}
