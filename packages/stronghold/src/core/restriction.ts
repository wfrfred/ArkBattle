import type { Contribution } from "arkbattle/core/common/contribution.js";
import * as common from "arkbattle/core/common/restriction.js";
import type { MatchState } from "./match.js";

export type Restriction<C> = common.Restriction<MatchState, C>;

export const allows: <C>(
    match: MatchState,
    context: C,
    entries: readonly Contribution<Restriction<C>>[],
    ignore?: (restriction: Restriction<C>) => boolean,
) => boolean = common.allows;

export const allowsResolved: <C>(
    match: MatchState,
    context: C,
    restrictions: readonly Restriction<C>[],
    ignore?: (restriction: Restriction<C>) => boolean,
) => boolean = common.allowsResolved;
