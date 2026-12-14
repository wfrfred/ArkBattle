import type { TilePosition } from "../../../../core/geometry/coordinate.js";
import { fromTiles, type Range } from "../../../../core/geometry/range.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import {
    resolveRange,
    resolveRangeTiles,
    type Definition as RangeDefinition,
    type Range as UnitRange,
} from "../../../../core/unit/capability/range/index.js";
import type { Unit } from "../../../../core/unit/index.js";

export interface BorrowableRange extends RangeDefinition {
    readonly borrowedTiles?: readonly TilePosition[];
}

export function borrowedRange(unit: Unit & UnitRange & Occupancy): Range {
    const range: BorrowableRange = unit.definition.range;
    if (range.borrowedTiles !== undefined) {
        return fromTiles(range.borrowedTiles, unit.occupancy.direction ?? "RIGHT");
    }

    return unit.occupancy.direction === null
        ? fromTiles(resolveRangeTiles(unit), "RIGHT")
        : resolveRange(unit);
}
