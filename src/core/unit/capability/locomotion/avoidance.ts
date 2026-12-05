import { Vec2 } from "../../../common/vector.js";
import { HIGH_COST_THRESHOLD, type Map } from "../../../battlefield/navigation/map.js";
import type { MotionMode } from "../../../battlefield/navigation/state.js";
import {
    Tile,
    World,
    type TilePosition,
    type WorldPosition,
} from "../../../geometry/coordinate.js";
import { TICKS_PER_SECOND } from "../../../tick.js";

const PENETRATION_THRESHOLD = 0.25;
const TERRAIN_FORCE_SCALE = 2;
const NORMALIZATION_EPSILON = 0.00001;
const MIN_VELOCITY_SCALE = 0.5;

const NEIGHBORS: readonly TilePosition[] = [
    [0, 1],
    [1, 1],
    [1, 0],
    [1, -1],
    [0, -1],
    [-1, -1],
    [-1, 0],
    [-1, 1],
];

export function nearestPassableNeighbor(
    map: Map,
    tile: TilePosition,
    position: WorldPosition,
): WorldPosition | null {
    let nearest: WorldPosition | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;

    for (const offset of NEIGHBORS) {
        const neighbor = Vec2.add(tile, offset);
        if (map.get(neighbor)?.passable !== true) {
            continue;
        }

        const center = Tile.center(neighbor);
        const distance = Vec2.distanceSquared(position, center);
        if (distance < nearestDistance) {
            nearest = center;
            nearestDistance = distance;
        }
    }

    return nearest;
}

function terrainForce(
    map: Map,
    mode: MotionMode,
    position: WorldPosition,
    halfBodyWidth: number,
): WorldPosition {
    const tile = World.toTile(position);
    const current = map.get(tile);
    if (current === undefined) {
        return [0, 0];
    }
    if (!current.passable) {
        const neighbor = nearestPassableNeighbor(map, tile, position);

        return neighbor === null ? [0, 0] : Vec2.sub(neighbor, Tile.center(tile));
    }

    const center = Tile.center(tile);
    let x = 0;
    let y = 0;

    for (const [col, row] of NEIGHBORS) {
        const neighbor = map.get(Vec2.add(tile, [col, row]));
        if (
            neighbor === undefined ||
            (neighbor.passable && (mode === "FLY" || neighbor.cost < HIGH_COST_THRESHOLD))
        ) {
            continue;
        }

        const horizontal =
            Math.abs(col) *
            (Math.max(0, (position[0] + col * halfBodyWidth - center[0]) * col) -
                PENETRATION_THRESHOLD);
        const vertical =
            Math.abs(row) * (Math.max(0, (position[1] - center[1]) * row) - PENETRATION_THRESHOLD);
        if (horizontal > 0 && vertical > 0) {
            const average = (horizontal + vertical) / 2;

            x -= TERRAIN_FORCE_SCALE * average * col;
            y -= TERRAIN_FORCE_SCALE * average * row;
        } else if (Math.abs(row) + Math.abs(col) === 1 && (horizontal > 0 || vertical > 0)) {
            x -= TERRAIN_FORCE_SCALE * horizontal * col;
            y -= TERRAIN_FORCE_SCALE * vertical * row;
        }
    }

    const magnitude = Math.hypot(x, y);

    return magnitude > NORMALIZATION_EPSILON ? [x / magnitude, y / magnitude] : [0, 0];
}

export function calculate(
    map: Map,
    mode: MotionMode,
    position: WorldPosition,
    halfBodyWidth: number,
    direction: WorldPosition,
    velocity: WorldPosition,
    speed: number,
): WorldPosition {
    const magnitude = Vec2.length(direction);
    const heading: Vec2 =
        magnitude > NORMALIZATION_EPSILON ? Vec2.scale(direction, 1 / magnitude) : [0, 0];
    const force = terrainForce(map, mode, position, halfBodyWidth);
    const projection = Vec2.dot(force, heading);
    const scale = Math.max(MIN_VELOCITY_SCALE, Vec2.length(velocity) / speed);

    return [
        ((force[0] - projection * heading[0]) * scale) / TICKS_PER_SECOND ** 2,
        ((force[1] - projection * heading[1]) * scale) / TICKS_PER_SECOND ** 2,
    ];
}
