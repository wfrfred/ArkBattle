import * as THREE from "three";
import type {
    TerrainKind,
    TileCoord,
    TileElevation,
    UnitAnchor,
    UnitView,
    WorldCoord,
} from "../scene/index.js";

export const LOWLAND_Y = 0;
export const GRAPHIC = { south: 0.2, up: 0.06 } as const;
// Stronghold v0.4.0 TILE_H.wall / TILE_H.platform and FLY_HOVER.
export const HIGHLAND_Y = 0.42;
// ArkBattle's procedural pit; the reference has no matching recessed-hole class.
export const HOLE_Y = -0.34;
export const AIR_HOVER_Y = 1.3;
export const SUPPORT_LIFT_Y = 0.465;
export const PICKER_Y_OFFSET = 0.14;
export const PICKER_ARM_OFFSET = 0.72;

export function elevationTopY(elevation: TileElevation, terrain: TerrainKind): number {
    if (terrain === "HOLE") {
        return HOLE_Y;
    }

    return elevation === "HIGHLAND" ? HIGHLAND_Y : LOWLAND_Y;
}

/** Flying enemies retain their road-plane height when crossing raised tiles. */
export function unitVisualBaseY(unit: Pick<UnitView, "layer" | "role">, surfaceY: number): number {
    if (unit.layer !== "AIR") {
        return surfaceY;
    }

    return (unit.role === "ENEMY" ? LOWLAND_Y : surfaceY) + AIR_HOVER_Y;
}

function tileKey(tile: TileCoord): string {
    return `${tile[0]},${tile[1]}`;
}

export function supportLiftAt(tile: TileCoord, supports: ReadonlySet<string>): number {
    return supports.has(tileKey(tile)) ? SUPPORT_LIFT_Y : 0;
}

export function supportTileKeys(
    units: readonly Pick<UnitView, "present" | "occupancySlot" | "tile">[],
): Set<string> {
    const tiles = new Set<string>();
    for (const unit of units) {
        if (unit.present && unit.occupancySlot === "SUPPORT" && unit.tile !== null) {
            tiles.add(tileKey(unit.tile));
        }
    }

    return tiles;
}

export function supportLift(
    unit: Pick<UnitAnchor, "occupancySlot" | "tile" | "supported">,
    supportTiles: ReadonlySet<string>,
): number {
    if (unit.supported !== undefined) {
        return unit.supported ? SUPPORT_LIFT_Y : 0;
    }
    return unit.occupancySlot === "OCCUPANT" && unit.tile !== null
        ? supportLiftAt(unit.tile, supportTiles)
        : 0;
}

/**
 * Single authoritative space conversion between ArkBattle world space
 * ([x, y], where tile [col, row] is centered at [col, row] with +x right and +y up)
 * and Three.js world space (+X right, +Y up, -Z north/+row).
 */
export function worldToThree(world: WorldCoord, y = 0): THREE.Vector3 {
    return new THREE.Vector3(world[0], y, -world[1]);
}

export function chestAt(world: WorldCoord, baseY: number, camera: THREE.Camera): THREE.Vector3 {
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    return new THREE.Vector3(
        world[0],
        baseY + GRAPHIC.up,
        -world[1] + GRAPHIC.south,
    ).addScaledVector(up, 0.4);
}

export function tileToThree(tile: TileCoord, y = 0): THREE.Vector3 {
    return new THREE.Vector3(tile[0], y, -tile[1]);
}

export function threeToWorld(vector: THREE.Vector3): WorldCoord {
    return [vector.x, -vector.z];
}

/**
 * Banker's rounding (half-to-even), matching ArkBattle Core's World.toTile contract.
 */
export function roundToEven(value: number): number {
    const floor = Math.floor(value);
    const diff = value - floor;
    if (diff < 0.5) {
        return floor;
    }
    if (diff > 0.5) {
        return floor + 1;
    }

    return floor % 2 === 0 ? floor : floor + 1;
}
