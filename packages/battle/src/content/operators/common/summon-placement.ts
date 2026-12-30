import { get } from "../../../core/battlefield/map/map.js";
import type { Contribution } from "../../../core/common/contribution.js";
import type { Placement } from "../../../core/placement.js";
import type { PlacementRestriction } from "../../../core/unit/capability/deployable/index.js";
import { normal } from "../../terrain/condition.js";

export const normalSite: Contribution<PlacementRestriction> = {
    id: "summon/normal-site",
    group: null,
    value: {
        allows(field, { destination }) {
            const { siteCondition } = get(field.map, destination.tile)!.state;

            return siteCondition === null || siteCondition === normal;
        },
    },
};

export function matchingPlacement(position: Placement): Contribution<PlacementRestriction> {
    return {
        id: "summon/matching-placement",
        group: null,
        value: {
            allows(field, { destination }) {
                const { placement } = get(field.map, destination.tile)!.state;

                return placement === position || placement === "ALL";
            },
        },
    };
}

export const lowland: Contribution<PlacementRestriction> = {
    id: "summon/lowland",
    group: null,
    value: {
        allows: (field, { destination }) =>
            get(field.map, destination.tile)!.state.elevation === "LOWLAND",
    },
};

export const requireDirection: Contribution<PlacementRestriction> = {
    id: "summon/require-direction",
    group: null,
    value: { allows: (_, { destination }) => destination.direction !== null },
};

export const noDirection: Contribution<PlacementRestriction> = {
    id: "summon/no-direction",
    group: null,
    value: { allows: (_, { destination }) => destination.direction === null },
};
