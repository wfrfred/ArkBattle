import { Vec2 } from "arkbattle/core/common/vector.js";
import { Tile, type TilePosition } from "arkbattle/core/geometry/coordinate.js";
import { DIRECTIONS } from "arkbattle/core/geometry/direction.js";
import { contains, type Map as BattlefieldMap } from "arkbattle/core/battlefield/map/map.js";
import type { FacingDirection, TileCoord } from "../scene/index.js";

/**
 * Projects a relative tile range (defined in RIGHT-facing coordinates) onto
 * absolute map tiles for a given origin tile and facing direction.
 */
export function projectRangeTiles(
    map: BattlefieldMap,
    origin: TileCoord,
    relativeRange: readonly TilePosition[],
    direction: FacingDirection,
): readonly TileCoord[] {
    const result: TileCoord[] = [];
    const seen = new Set<string>();

    for (const offset of relativeRange) {
        const tile = Vec2.add(origin, Tile.rotate(offset, direction));
        if (!contains(map, tile)) {
            continue;
        }

        const key = `${tile[0]},${tile[1]}`;
        if (!seen.has(key)) {
            seen.add(key);
            result.push(tile);
        }
    }

    return result;
}

export function buildPreviewRanges(
    map: BattlefieldMap,
    origin: TileCoord,
    relativeRange: readonly TilePosition[],
): Readonly<Record<FacingDirection, readonly TileCoord[]>> {
    const ranges = {} as Record<FacingDirection, readonly TileCoord[]>;

    for (const direction of DIRECTIONS) {
        ranges[direction] = projectRangeTiles(map, origin, relativeRange, direction);
    }

    return ranges;
}
