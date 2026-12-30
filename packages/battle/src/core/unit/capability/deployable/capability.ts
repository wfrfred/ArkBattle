import { deploymentOf } from "../classification/ownership.js";
import type * as contribution from "../../../common/contribution.js";
import type { State as BattleState, Result } from "../../../battle/state.js";
import type { State as BattlefieldState } from "../../../battlefield/state.js";
import { validateRestrictions, type Restriction } from "../../../common/restriction.js";
import type { Unit } from "../../unit.js";
import type { Ref } from "../../../ref.js";
import { assertNonnegativeNumber } from "../../../common/assert.js";
import type { Card } from "../../../battle/deployment/deck/card/card.js";
import type { Restriction as BaseRestriction } from "../../../restriction.js";
import {
    hasOccupancy,
    type Occupancy,
    type Initial as Destination,
} from "../occupancy/capability.js";
import { removed } from "../../hook.js";
import { release } from "../../../battle/deployment/slot/operations.js";
import { TICKS_PER_SECOND } from "../../../tick.js";
import { createRegistrationOperations } from "../../registration.js";
import type { Placement } from "../../../placement.js";

export interface Definition extends Restrictions {
    readonly placement: Placement;
    readonly refund: {
        readonly rate: number;
        readonly limit: "BASE_COST" | "DEPLOYMENT_COST";
    } | null;
    readonly retreat?: (battle: BattleState, host: Ref<Unit & Deployable>) => BattleState;
}

export interface Restrictions {
    readonly placementRestrictions: readonly contribution.Contribution<PlacementRestriction>[];
    readonly retreatRestrictions: readonly contribution.Contribution<RetreatRestriction>[];
}

export interface State extends Restrictions {
    readonly additionalPlacement: Placement;
    readonly card: Ref<Card> | null;
    readonly cost: number;
    readonly slots: number;
    readonly refund: {
        readonly rate: number;
        readonly limit: number;
    } | null;
}

export interface PlacementContext {
    readonly destination: Destination;
    readonly owner: Unit | null;
    readonly redeployment: {
        readonly previous: Unit & Deployable;
        readonly kind: "SELF" | "EXTERNAL";
    } | null;
}

export interface RetreatContext {
    readonly self: Unit & Deployable;
}

export type PlacementRestriction = Restriction<BattlefieldState, PlacementContext>;

export type RetreatRestriction = BaseRestriction<RetreatContext>;

export type Deployable = Occupancy & {
    readonly definition: { readonly deployable: Definition };
    readonly deployable: State;
};

export function initialize<
    U extends Unit & Occupancy & { readonly definition: { readonly deployable: Definition } },
>(battle: BattleState, unit: U): Result<U & Deployable> {
    if (!hasOccupancy(unit)) {
        throw new TypeError("deployable requires occupancy");
    }

    const { refund, placementRestrictions, retreatRestrictions } = unit.definition.deployable;
    validateRestrictions(placementRestrictions);
    validateRestrictions(retreatRestrictions);

    if (refund !== null) {
        assertNonnegativeNumber(refund.rate, "withdrawal refund rate");
    }

    return {
        state: battle,
        value: {
            ...unit,
            hooks: unit.hooks.set(removed, {
                id: "@deployable/release-slot",
                priority: 0,
                invoke: (current, departure) => {
                    const unit = departure.unit as Unit & Deployable;
                    const { slots } = unit.deployable;
                    const deployment = deploymentOf(unit);
                    if (deployment !== null) {
                        const delay = departure.reason === "DEATH" ? TICKS_PER_SECOND : 0;
                        current = release(current, deployment, slots, delay);
                    }

                    return { state: current, value: undefined };
                },
            }),
            deployable: {
                additionalPlacement: "NONE",
                card: null,
                cost: 0,
                slots: 0,
                refund: null,
                placementRestrictions,
                retreatRestrictions,
            },
        },
    };
}

export function hasDeployable<U extends Unit>(unit: U): unit is U & Deployable {
    return "deployable" in unit && "deployable" in unit.definition;
}

export const { set: setRestriction, remove: removeRestriction } = createRegistrationOperations<
    Unit & Deployable
>()<"deployable", keyof Restrictions>("deployable");
