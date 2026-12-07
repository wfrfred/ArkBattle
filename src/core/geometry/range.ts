import { Vec2 } from "../common/vector.js";
import { Tile, type TilePosition } from "./coordinate.js";
import type { Direction } from "./direction.js";
import type { Shape } from "./shape.js";

export type Range = readonly Shape[];

export function fromTiles(tiles: readonly TilePosition[], direction: Direction | null): Range {
    if (direction === null) {
        return [];
    }

    return tiles.map((tile) => ({
        type: "BOX",
        offset: Tile.center(Tile.rotate(tile, direction)),
        halfExtents: [0.5, 0.5],
    }));
}

export function containsTile(
    origin: TilePosition,
    offsets: readonly TilePosition[],
    direction: Direction | null,
): (tile: TilePosition) => boolean {
    if (direction === null) {
        return () => false;
    }

    const tiles = offsets.map((offset) => Vec2.add(origin, Tile.rotate(offset, direction)));

    return (tile) => tiles.some((position) => Vec2.equal(position, tile));
}
