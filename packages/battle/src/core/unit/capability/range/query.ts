import { assertSafeInteger } from "../../../common/assert.js";
import { roundToEven } from "../../../common/math.js";
import type { TilePosition } from "../../../geometry/coordinate.js";
import * as geometry from "../../../geometry/range.js";
import * as attribute from "../../attribute.js";
import type { Unit } from "../../unit.js";
import type { Occupancy } from "../occupancy/index.js";
import { forwardExtendDefinition, type Range } from "./capability.js";

export function resolveForwardExtend(unit: Unit & Range): number {
    return attribute.resolve(forwardExtendDefinition, unit.range.forwardExtend);
}

export function resolveRange(unit: Unit & Range & Occupancy): geometry.Range {
    const extension = resolveForwardExtend(unit);

    return roundToEven(extension) === 0
        ? geometry.fromTiles(unit.range.tiles, unit.occupancy.direction)
        : geometry.fromExtendedTiles(unit.range.tiles, unit.occupancy.direction, extension);
}

export function resolveRangeTiles(unit: Unit & Range): readonly TilePosition[] {
    const extension = resolveForwardExtend(unit);
    if (roundToEven(extension) === 0) {
        return unit.range.tiles;
    }

    const tiles: TilePosition[] = [];
    const seen = new Set<string>();

    for (const {
        offset: [x, y],
        halfExtents: [halfLength, halfWidth],
    } of geometry.fromExtendedTiles(unit.range.tiles, "RIGHT", extension)) {
        if (halfLength === 0) {
            continue;
        }

        const minX = Math.ceil(x - halfLength) + 0;
        const maxX = Math.floor(x + halfLength) + 0;
        const minY = Math.ceil(y - halfWidth) + 0;
        const maxY = Math.floor(y + halfWidth) + 0;

        for (const bound of [minX, maxX, minY, maxY]) {
            assertSafeInteger(bound, "range tile bound");
        }

        for (let tx = minX; tx <= maxX; tx++) {
            for (let ty = minY; ty <= maxY; ty++) {
                const key = `${tx},${ty}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    tiles.push([tx, ty]);
                }
            }
        }
    }

    return tiles;
}
