export type TileCoord = readonly [col: number, row: number];

export type WorldCoord = readonly [x: number, y: number];

export type FacingDirection = "UP" | "RIGHT" | "DOWN" | "LEFT";

export type TileElevation = "LOWLAND" | "HIGHLAND";

export type TilePlacement = "NONE" | "MELEE" | "RANGED" | "ALL";

export type TerrainKind =
    | "NORMAL"
    | "HOLE"
    | "INFECTION"
    | "MIRE"
    | "GRASSLAND"
    | "SPEEDUP"
    | "DEEPSEA"
    | "SMOG"
    | "OTHER";

export type MarkerKind = "START" | "END" | "TELEPORT_IN" | "TELEPORT_OUT";

export interface TileView {
    readonly col: number;
    readonly row: number;
    /** Physical board surface elevation, excluding separately rendered supports. */
    readonly elevation: TileElevation;
    readonly placement: TilePlacement;
    readonly terrain: TerrainKind;
    readonly allowsBlocking: boolean;
    readonly walkable?: boolean;
    readonly walkCost: number;
}

export interface MarkerView {
    readonly type: MarkerKind;
    readonly position: TileCoord;
}

export interface BoardMapView {
    readonly rows: number;
    readonly columns: number;
    readonly tiles: readonly TileView[];
    readonly markers: readonly MarkerView[];
}
