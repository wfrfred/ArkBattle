import type { State as BattleState } from "../../../battle/state.js";
import type { Ref } from "../../../common/ref.js";
import { allows } from "../../../restriction.js";
import type { Unit } from "../../unit.js";
import { hasDeployable, type Deployable } from "./capability.js";
import type { Placement } from "../../../placement.js";

export function resolvePlacement(self: Unit & Deployable): Placement {
    const { placement } = self.definition.deployable;
    const { additionalPlacement } = self.deployable;

    if (placement === "NONE") {
        return additionalPlacement;
    }

    return additionalPlacement === "NONE" || additionalPlacement === placement ? placement : "ALL";
}

export function placement(values: readonly Placement[]): (unit: Unit) => boolean {
    return (unit) => hasDeployable(unit) && values.includes(resolvePlacement(unit));
}

export function canRetreat(battle: BattleState, reference: Ref<Unit & Deployable>): boolean {
    const self = reference.get(battle);

    return (
        self?.lifecycle === "ACTIVE" &&
        allows(battle, { self }, self.deployable.retreatRestrictions)
    );
}

export function resolveRefund(self: Unit & Deployable): number | null {
    const { refund, cost } = self.deployable;

    return refund === null
        ? null
        : Math.max(0, Math.floor(Math.min(cost * refund.rate, refund.limit)));
}
