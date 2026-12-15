import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import { parseRange } from "../../../../data/range.js";
import type { Tables } from "../../../../data/tables.js";
import type { Talent } from "../../common/parameters/talent.js";

export function rinXRange(talents: readonly Talent[], tables: Tables) {
    const rangeId = talents.find((candidate) => candidate.key === "10")?.rangeId;
    if (rangeId === null || rangeId === undefined) {
        throw new RangeError("RIN-X requires a range binding");
    }

    return parseRange(tables.ranges, rangeId);
}

export const baseLimit = 3;

export function rinYLimit(board: Blackboard, key: "attack@max_target" | "skill@max_target") {
    const limit = value(board, key);
    assertPositiveSafeInteger(limit, key);

    return limit;
}
