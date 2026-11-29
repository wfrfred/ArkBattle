import * as THREE from "three";
import type { TerrainKind, TileCoord, TileElevation, WorldCoord } from "../scene/index.js";

export const LOWLAND_Y = 0;
export const HIGHLAND_Y = 0.44;
export const HOLE_Y = -0.34;
export const AIR_HOVER_Y = 0.92;
export const SUPPORT_LIFT_Y = 0.22;
export const PICKER_Y_OFFSET = 0.14;
export const PICKER_ARM_OFFSET = 0.72;
/** Shared oblique camera pitch; upright Spine cards compensate its foreshortening. */
export const BOARD_CAMERA_PITCH = THREE.MathUtils.degToRad(58);

export function elevationTopY(elevation: TileElevation, terrain: TerrainKind): number {
    if (terrain === "HOLE") {
        return HOLE_Y;
    }

    return elevation === "HIGHLAND" ? HIGHLAND_Y : LOWLAND_Y;
}

/**
 * Single authoritative space conversion between ArkBattle world space
 * ([x, y], where tile [col, row] is centered at [col, row] with +x right and +y up)
 * and Three.js world space (+X right, +Y up, -Z north/+row).
 */
export function worldToThree(world: WorldCoord, y = 0): THREE.Vector3 {
    return new THREE.Vector3(world[0], y, -world[1]);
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
