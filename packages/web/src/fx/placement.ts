import type { Camera, Vector3 } from "three";
import type { EffectBurst, FacingDirection, UnitAnchor, WorldCoord } from "../scene/index.js";
import type { UnitMounts } from "../stage/index.js";
import { chestAt, worldToThree } from "../stage/space.js";

export interface Placement {
    space: "terrain" | "world" | "unit";
    pos: [number, number, number];
    yaw?: number;
    scale?: number;
    mirror?: boolean;
    flipY?: boolean;
    groundZ?: number;
    rootRot?: number[] | null;
    mountRot?: number[] | null;
}

const YAW: Record<FacingDirection, number> = {
    RIGHT: 0,
    UP: Math.PI / 2,
    LEFT: Math.PI,
    DOWN: -Math.PI / 2,
};

// Stronghold Graphic tilt is −30° around X. A left-facing mount also turns 180° around local Y.
const GRAPHIC = [-0.258819, 0, 0, 0.965926];
const GRAPHIC_LEFT = [0, 0.965926, -0.258819, 0];
const IDENTITY = [0, 0, 0, 1];

function unityPoint({ x, y, z }: Vector3): Placement["pos"] {
    return [x, -z, -y];
}

export function groundRoot([x, y]: WorldCoord, height: number): Placement {
    return { space: "world", pos: [x, y, -height], groundZ: -height };
}

export function projectileRoot(position: Vector3, heading: number): Placement {
    return {
        space: "world",
        pos: unityPoint(position),
        yaw: heading,
        rootRot: IDENTITY,
        groundZ: 0,
    };
}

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

export function effectRoot(
    unit: UnitAnchor,
    mount: EffectBurst["mount"],
    baseY: number,
    surfaceY: number,
    camera: Camera,
    mounts?: UnitMounts,
): Placement {
    const { position } = unit;
    if (mount === "root") {
        return {
            space: "unit",
            pos: [position[0], position[1], -baseY],
            groundZ: -surfaceY,
            rootRot: GRAPHIC,
        };
    }
    if (mount === "hit") {
        const hit = mounts?.hitAnchor?.(unit, baseY) ?? chestAt(position, baseY, camera);
        return { space: "unit", pos: unityPoint(hit), groundZ: -surfaceY, rootRot: GRAPHIC };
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
    const pos = unityPoint(origin);
    pos[2] = -((mount.overwriteHeight ? 0 : origin.y) + (mount.heightOffset ?? 0));

    const left = (unit.horizontalFacing ?? unit.deployDirection) === "LEFT";
    const inherit =
        follow && !mount.keepOriginRotation
            ? follow !== "GROUND"
            : spawn === "MUZZLE_POINT" || spawn?.startsWith("MP_SPECIAL_");
    const graphic = spawn === "FOOT_POINT" || spawn === "HIT_POINT" || spawn === "HEAD_POINT";
    const place: Placement = {
        space: point === "GROUND" ? "world" : "unit",
        pos,
        ...(mount.scaleMultiplier !== undefined && { scale: mount.scaleMultiplier }),
        groundZ: -surfaceY,
        rootRot: inherit ? null : graphic ? GRAPHIC : IDENTITY,
        mountRot: inherit ? (left ? GRAPHIC_LEFT : GRAPHIC) : null,
    };
    if (rotate === "FOUR_DIRECTION" || rotate === "ANY_DIR") {
        place.yaw = YAW[unit.deployDirection ?? unit.horizontalFacing ?? "RIGHT"];
    } else if (!inherit && (rotate === "FLIP_TWO_SIDE" || mount.followScaleSign)) {
        const flipLeft = mount.flipFrom ? mount.flipFrom === "LEFT" : left;
        place.mirror = flipLeft !== !!mount.leftIsDefault;
    }
    return place;
}
