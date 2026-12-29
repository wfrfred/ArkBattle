import type { State as BattleState } from "./battle/state.js";
import type { Contribution } from "./common/contribution.js";
import * as common from "./common/restriction.js";

export type Restriction<C> = common.Restriction<BattleState, C>;

export const validateRestrictions: <C>(entries: readonly Contribution<Restriction<C>>[]) => void =
    common.validateRestrictions;

export const allows: <C>(
    battle: BattleState,
    context: C,
    entries: readonly Contribution<Restriction<C>>[],
    ignore?: (restriction: Restriction<C>) => boolean,
) => boolean = common.allows;
