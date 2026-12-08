import { deploymentTypeTag } from "../../../../../common/deployment-type.js";
import * as capabilities from "../../../../../../common/capabilities.js";
import { tokenId, type MachineParameters } from "../../parameters.js";
import { hooks } from "./effect.js";
import { activeOwner, type Owner } from "../../../../../common/summon-owner.js";

export function machine(owner: Owner, parameters: MachineParameters) {
    const definition = {
        id: tokenId,
        machineOwner: owner.reference,
        side: { value: "ALLY" } as const,
        profession: { base: "TOKEN", sub: null, extra: [] } as const,
        tags: { groups: [], filters: [deploymentTypeTag("ALL")] },
        targetable: capabilities.targetable(
            "DEVICE",
            "CREATION_ORDER",
            parameters.attributes.taunt,
        ),
        vitality: capabilities.vitality(parameters.attributes),
        layer: { type: "GROUND" } as const,
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } } as const,
        occupancy: { slot: "OCCUPANT" } as const,
        deployable: { placement: "ALL" as const, retreatRestrictions: [], refund: null },
        hooks: hooks(activeOwner(owner), parameters),
    };

    return definition;
}
