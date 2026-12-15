import { Vec2 } from "../common/vector.js";
import { roundToEven } from "../common/math.js";
import { Tile, type TilePosition } from "./coordinate.js";
import type { Direction } from "./direction.js";
import type { Shape } from "./shape.js";

export type Range = readonly Shape[];

type Box = Extract<Shape, { type: "BOX" }>;

type Circle = Extract<Shape, { type: "CIRCLE" }>;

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

export function extendForward(shape: Box, extension: number): Box;
export function extendForward(shape: Circle, extension: number): Circle;
export function extendForward(shape: Box | Circle, extension: number): Box | Circle;
export function extendForward(shape: Box | Circle, extension: number): Box | Circle {
    if (shape.type === "CIRCLE") {
        return { ...shape, radius: Math.min(1e6, Math.max(0.0001, shape.radius + extension)) };
    }

    const [halfLength, halfWidth] = shape.halfExtents;
    const extended = Math.max(0, halfLength + roundToEven(extension) / 2);

    return {
        ...shape,
        offset: [shape.offset[0] + (extended - halfLength), shape.offset[1]],
        halfExtents: [extended, halfWidth],
    };
}

function tileBoxes(tiles: readonly TilePosition[]): readonly Box[] {
    const ordered = [...tiles].sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    const all = new Set(tiles.map(([x, y]) => `${x},${y}`));
    const remaining = new Set(all);
    const boxes: Box[] = [];

    for (const [x, y] of ordered) {
        if (!remaining.has(`${x},${y}`)) {
            continue;
        }

        let minY = y;

        while (all.has(`${x},${minY - 1}`)) {
            minY--;
        }

        let maxX = x;

        // Test against all original cells, not merely unconsumed cells; native boxes can overlap.
        for (let column = x; ; column++) {
            let complete = true;

            for (let row = minY; row <= y; row++) {
                if (!all.has(`${column},${row}`)) {
                    complete = false;
                    break;
                }
            }
            if (!complete) {
                break;
            }

            maxX = column;

            for (let row = minY; row <= y; row++) {
                remaining.delete(`${column},${row}`);
            }
        }

        boxes.push({
            type: "BOX",
            offset: [x + (maxX - x) / 2, minY + (y - minY) / 2],
            halfExtents: [(maxX - x + 1) / 2, (y - minY + 1) / 2],
        });
    }

    return boxes;
}

export function fromExtendedTiles(
    tiles: readonly TilePosition[],
    direction: Direction | null,
    extension: number,
): readonly Box[] {
    if (direction === null) {
        return [];
    }

    return tileBoxes(tiles).map((box) => {
        const extended = extendForward(box, extension);
        const [x, y] = extended.halfExtents;

        return {
            ...extended,
            offset: Tile.rotate(extended.offset, direction),
            halfExtents: direction === "UP" || direction === "DOWN" ? [y, x] : [x, y],
        };
    });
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
