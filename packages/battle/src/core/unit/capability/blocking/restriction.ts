import type { Restriction as BaseRestriction } from "../../../restriction.js";
import type { Side } from "../../../side.js";
import type { Unit } from "../../unit.js";
import type { Blocker } from "./blocker/blocker.js";
import type { Blockable } from "./blockable/blockable.js";
import { hasSide } from "../classification/index.js";

export interface RestrictionContext {
    readonly blocker: Unit & Blocker;
    readonly blockable: Unit & Blockable;
}

export type Restriction = BaseRestriction<RestrictionContext>;

export function sides(...sides: readonly Side[]): Restriction {
    return {
        allows: (_battle, { blockable }) =>
            hasSide(blockable) && sides.includes(blockable.side.value),
    };
}
