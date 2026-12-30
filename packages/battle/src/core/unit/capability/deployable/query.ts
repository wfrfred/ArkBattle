import type { State as BattleState } from "../../../battle/state.js";
import type { State as BattlefieldState } from "../../../battlefield/state.js";
import { at } from "../../../battlefield/occupancy.js";
import { get } from "../../../battlefield/map/map.js";
import { allows as allowsPlacement } from "../../../common/restriction.js";
import type { Initial } from "../occupancy/capability.js";
import type { Ref } from "../../../ref.js";
import { allows } from "../../../restriction.js";
import type { Unit } from "../../unit.js";
import { hasDeployable, type Deployable, type PlacementContext } from "./capability.js";
import type { Placement } from "../../../placement.js";

export function canPlace(
    field: BattlefieldState,
    definition: Deployable["definition"],
    destination: Initial,
    owner: Unit | null,
): boolean {
    return acceptsPlacement(field, definition, { destination, owner, redeployment: null });
}

export function acceptsPlacement(
    field: BattlefieldState,
    definition: Deployable["definition"],
    context: PlacementContext,
): boolean {
    const { destination, redeployment } = context;
    const tile = get(field.map, destination.tile);
    if (tile === undefined || tile.state.placement === "NONE") {
        return false;
    }

    const occupancy = at(field, destination.tile);
    const occupied =
        definition.occupancy.slot === "SUPPORT" ? occupancy?.support : occupancy?.occupant;
    if (occupied != null && occupied !== redeployment?.previous.ref) {
        return false;
    }

    const source = redeployment?.previous.deployable ?? definition.deployable;

    return allowsPlacement(field, context, source.placementRestrictions);
}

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
