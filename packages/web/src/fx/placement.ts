import { rootAlong, rootAt, type Root } from "@aue/fx";
import type { Camera, Vector3 } from "three";
import type { EffectBurst, FacingDirection, UnitAnchor } from "../scene/index.js";
import type { UnitMounts } from "../stage/index.js";
import { chestAt, worldToThree } from "../stage/space.js";

const DIRECTIONS: Record<FacingDirection, number[]> = {
    RIGHT: [1, 0, 0],
    UP: [0, 0, -1],
    LEFT: [-1, 0, 0],
    DOWN: [0, 0, 1],
};

function spawnPoint(spawn = "NONE"): string {
    switch (spawn) {
        case "MUZZLE_POINT":
        case "MUZZLE_POINT_WITHOUT_ROTATION":
            return "MUZZLE";
        case "HIT_POINT":
            return "HIT";
        case "HEAD_POINT":
            return "HEAD";
        case "GROUND_CENTER":
        case "GROUND_CENTER_WITH_TILE_HEIGHT":
        case "GROUND_CENTER_WITH_ZERO_HEIGHT":
        case "TILE_CENTER":
            return "GROUND";
        default:
            return spawn.startsWith("MP_SPECIAL_") ? spawn.slice(3) : "FOOT";
    }
}

function upright(o: number[], facing: number): Root {
    // Unit effects use local Y for height. AUE's rootAt lays XY flat on the board.
    return { o, ex: [facing, 0, 0], ey: [0, 1, 0], ez: [0, 0, -1] };
}

export function effectRoot(
    unit: UnitAnchor,
    mount: EffectBurst["mount"],
    baseY: number,
    surfaceY: number,
    camera: Camera,
    mounts?: UnitMounts,
): Root {
    const { position } = unit;
    if (mount === "root") {
        return upright(worldToThree(position, baseY).toArray(), 1);
    }
    if (mount === "hit") {
        const hit = mounts?.hitAnchor?.(unit, baseY) ?? chestAt(position, baseY, camera);
        return rootAt(hit.toArray(), 1);
    }

    const { spawn, follow, rotate } = mount;
    const point = follow ?? spawnPoint(spawn);
    let origin: Vector3;
    if (point === "GROUND") {
        origin = worldToThree(position, spawn === "GROUND_CENTER_WITH_ZERO_HEIGHT" ? 0 : surfaceY);
    } else if (point === "FOOT") {
        origin = worldToThree(position, baseY);
    } else {
        origin =
            mounts?.fxAnchor?.(unit, point, baseY) ??
            (point === "MUZZLE" || point === "HIT"
                ? chestAt(position, baseY, camera)
                : worldToThree(position, baseY));
    }
    const o = origin.toArray();
    o[1] = (mount.overwriteHeight ? 0 : origin.y) + (mount.heightOffset ?? 0);

    let root: Root;
    if (rotate === "FOUR_DIRECTION") {
        // Range prefabs extend along local +X, as do projectiles.
        const direction = unit.deployDirection ?? unit.horizontalFacing ?? "RIGHT";
        root = rootAlong(o, DIRECTIONS[direction]);
    } else {
        const left = (mount.flipFrom ?? unit.horizontalFacing ?? unit.deployDirection) === "LEFT";
        const flip = rotate === "FLIP_TWO_SIDE" || mount.followScaleSign;
        const facing = flip && left !== !!mount.leftIsDefault ? -1 : 1;
        root = point === "GROUND" ? rootAt(o, facing) : upright(o, facing);
    }
    const scale = mount.scaleMultiplier ?? 1;
    if (scale !== 1) {
        root.ex = root.ex.map((v) => v * scale);
        root.ey = root.ey.map((v) => v * scale);
        root.ez = root.ez.map((v) => v * scale);
    }
    return root;
}
