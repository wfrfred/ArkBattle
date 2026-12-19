import type { FacingDirection, TileCoord, WorldCoord } from "./board.js";
import type { UnitSide } from "./entity.js";

export type TileHighlightKind = "DEPLOY_VALID" | "RANGE" | "RANGE_SKILL" | "HOVER" | "SWAP_TARGET";

export interface TileHighlight {
    readonly position: TileCoord;
    readonly kind: TileHighlightKind;
}

export interface DragGhostOverlay {
    readonly label: string;
    readonly side: UnitSide;
    readonly tile: TileCoord | null;
    readonly hideBody?: boolean;
    readonly valid: boolean;
    readonly worldPosition: WorldCoord | null;
}

export interface DirectionPickerOverlay {
    readonly tile: TileCoord;
    readonly allowedDirections: readonly FacingDirection[];
    readonly direction: FacingDirection | null;
    readonly previewRanges: Readonly<Record<FacingDirection, readonly TileCoord[]>>;
    readonly label: string;
}

export interface BoardOverlay {
    readonly debugUnits?: boolean;
    readonly routes?: readonly (readonly TileCoord[])[];
    readonly highlights: readonly TileHighlight[];
    readonly selectedUnitKey: string | null;
    readonly hoveredTile: TileCoord | null;
    readonly hoveredUnitKey: string | null;
    readonly dragGhost: DragGhostOverlay | null;
    readonly directionPicker: DirectionPickerOverlay | null;
}

export const EMPTY_OVERLAY: BoardOverlay = {
    highlights: [],
    selectedUnitKey: null,
    hoveredTile: null,
    hoveredUnitKey: null,
    dragGhost: null,
    directionPicker: null,
};
