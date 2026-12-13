import { parseRange } from "../../../../data/range.js";
import type { Tables } from "../../../../data/tables.js";
import type { Talent } from "../../common/parameters/talent.js";

export function spcXRange(talents: readonly Talent[], tables: Tables) {
    const rangeId = talents.find((candidate) => candidate.key === "10")?.rangeId;
    if (!rangeId) {
        throw new RangeError("SPC-X requires a range binding");
    }

    return parseRange(tables.ranges, rangeId);
}
