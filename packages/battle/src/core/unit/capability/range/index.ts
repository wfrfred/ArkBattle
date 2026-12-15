export {
    hasRangeDefinition,
    hasRange,
    initialize,
    setTiles,
    setForwardExtendContribution,
    removeForwardExtendContribution,
    setForwardExtendRange,
    clearForwardExtendRange,
} from "./capability.js";

export type { Definition, State, Range } from "./capability.js";

export { resolveForwardExtend, resolveRange, resolveRangeTiles } from "./query.js";
