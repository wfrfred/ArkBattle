import type { TilePosition } from "../../../../core/geometry/coordinate.js";
import type { JsonObject } from "../../../../data/json.js";
import { parseRange } from "../../../../data/range.js";
import { selectPhase, type Configuration } from "./configuration.js";

export function selectRange(
    character: JsonObject,
    ranges: JsonObject,
    elite: Configuration["elite"],
): readonly TilePosition[] {
    return parseRange(ranges, selectPhase(character, elite).rangeId);
}
