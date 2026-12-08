import { deploymentTypeTag } from "../../../../common/deployment-type.js";
import { calculateOffset } from "../../../../../../core/battle/blocking/index.js";
import { blocker, sides } from "../../../../../../core/unit/capability/blocking/index.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { tokenId, type CarParameters } from "../parameters.js";
import type { Owner } from "../../../../common/summon-owner.js";

export function base(owner: Owner, parameters: CarParameters) {
    const { attributes } = parameters;

    return {
        id: tokenId,
        tacticianOwner: owner.reference,
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: [], filters: [deploymentTypeTag("MELEE")] },
        targetable: capabilities.targetable("DEFAULT", "CREATION_ORDER", attributes.taunt),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        facing: { restrictions: [] },
        occupancy: { slot: "OCCUPANT" },
        range: { tiles: parameters.range },
        blocker: {
            calculateOffset,
            capacity: attributes.blockCapacity,
            rule: blocker.ground,
            restrictions: [{ id: "blocking/sides", group: null, value: sides("ENEMY") }],
        },
        deployable: { placement: "MELEE" as const, retreatRestrictions: [], refund: null },
        vitality: capabilities.vitality(attributes),
        offense: capabilities.offense(attributes.attack),
    } as const;
}
