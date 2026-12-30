import { normalSite } from "../../../../../common/summon-placement.js";
import * as capabilities from "../../../../../../common/capabilities.js";
import { tokenId, type MachineParameters } from "../../parameters.js";
import { hooks } from "./effect.js";

export function machine(parameters: MachineParameters) {
    const definition = {
        id: tokenId,
        ownership: {},
        side: { value: "ALLY" } as const,
        profession: { base: "TOKEN", sub: null, extra: [] } as const,
        tags: { groups: [], filters: [] },
        targetable: capabilities.targetable(
            "DEVICE",
            "CREATION_ORDER",
            parameters.attributes.taunt,
        ),
        vitality: capabilities.vitality(parameters.attributes),
        layer: { type: "GROUND" } as const,
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } } as const,
        occupancy: { slot: "OCCUPANT" } as const,
        deployable: {
            placement: parameters.position,
            placementRestrictions: [normalSite],
            retreatRestrictions: [],
            refund: null,
        },
        hooks: hooks(parameters),
    };

    return definition;
}
