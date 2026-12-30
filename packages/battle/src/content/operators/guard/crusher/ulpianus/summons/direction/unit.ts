import type { State } from "../../../../../../../core/battle/index.js";
import type { Owner } from "../../../../../common/summon-owner.js";
import { at } from "../../../../../../../core/battlefield/occupancy.js";
import { ref } from "../../../../../../../core/ref.js";
import { install } from "../../../../../../../core/effect/index.js";
import {
    stunImmunity,
    coldImmunity,
    frozenImmunity,
    sleepImmunity,
} from "../../../../../../../core/effects/abnormal/index.js";
import { allyUntargetable } from "../../../../../../../core/effects/visibility.js";
import { invincible } from "../../../../../../../core/effects/protection/index.js";
import type { ActivationRef } from "../../../../../../../core/unit/capability/skill/index.js";
import type { TilePosition } from "../../../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../../../core/hook.js";
import * as units from "../../../../../../../core/unit/index.js";
import { hasTargetable } from "../../../../../../../core/unit/capability/targetable/capability.js";
import * as capabilities from "../../../../../../common/capabilities.js";
import { tokenId, type S3 } from "../../parameters.js";

export function initialize(
    battle: State,
    owner: Owner["reference"],
    activation: ActivationRef,
    tile: TilePosition,
    attributes: S3["marker"],
) {
    if (at(battle.battlefield, tile)?.occupant) {
        return { state: battle, value: null };
    }

    const definition = {
        id: tokenId,
        owner,
        activation,
        ownership: {},
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        targetable: capabilities.targetable("DEVICE", "CREATION_ORDER", attributes.taunt),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        occupancy: { slot: "OCCUPANT" },
        deployable: {
            placement: "MELEE",
            placementRestrictions: [
                { id: "ulpianus/direction", group: null, value: { allows: () => false } },
            ],
            refund: null,
            retreatRestrictions: [
                { id: "ulpianus/direction", group: null, value: { allows: () => false } },
            ],
        },
        offense: capabilities.offense(attributes.attack),
        vitality: capabilities.vitality(attributes),
        hooks: Hooks.empty().set(units.entered, {
            id: "ulpianus/direction",
            priority: 0,
            invoke(battle, unit) {
                if (hasTargetable(unit)) {
                    const host = ref(unit);

                    for (const effect of [
                        invincible,
                        allyUntargetable,
                        stunImmunity,
                        frozenImmunity,
                        coldImmunity,
                        sleepImmunity,
                    ]) {
                        battle = install(battle, host, effect, {
                            source: host,
                            scopes: [],
                            enabled: true,
                            durable: false,
                            resistable: false,
                            expiration: { type: "INFINITE" },
                        }).state;
                    }
                }

                return { state: battle, value: undefined };
            },
        }),
    } as const;

    return units.initialize(battle, {
        definition,
        position: tile,
        initial: { occupancy: { tile, direction: null } },
        hooks: Hooks.empty(),
    });
}
