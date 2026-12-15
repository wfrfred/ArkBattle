import type { Contribution } from "../../../../common/contribution.js";
import { allows, type Restriction as BaseRestriction } from "../../../../restriction.js";
import type { State as BattleState } from "../../../state.js";
import type { Card } from "./card.js";
import type { DeployRequest } from "./request.js";

export interface DeploymentContext {
    readonly request: DeployRequest;
}

export interface SelectionContext {
    readonly self: Card;
    readonly purpose: "ELIGIBLE" | "LISTED" | "IN_HAND";
}

export type DeploymentRestriction = BaseRestriction<DeploymentContext>;

export type SelectionRestriction = BaseRestriction<SelectionContext>;

export interface Restrictions {
    readonly deploymentRestrictions: readonly Contribution<DeploymentRestriction>[];
    readonly selectionRestrictions: readonly Contribution<SelectionRestriction>[];
}

export function allowsSelection(
    battle: BattleState,
    self: Card,
    purpose: SelectionContext["purpose"],
): boolean {
    return allows(battle, { self, purpose }, self.selectionRestrictions);
}
