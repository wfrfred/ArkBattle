import type { State } from "../../../../../../../core/battle/index.js";
import { at } from "../../../../../../../core/battlefield/occupancy.js";
import { ref } from "../../../../../../../core/ref.js";
import { install } from "../../../../../../../core/effect/index.js";
import {
    isolate,
    stunImmunity,
    coldImmunity,
    frozenImmunity,
    sleepImmunity,
} from "../../../../../../../core/effects/abnormal/index.js";
import { invincible } from "../../../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../../../core/hook.js";
import { setOwnership } from "../../../../../../../core/unit/capability/classification/index.js";
import * as units from "../../../../../../../core/unit/index.js";
import { hasTargetable } from "../../../../../../../core/unit/capability/targetable/capability.js";
import * as capabilities from "../../../../../../common/capabilities.js";
import type { Journey } from "../../s3/movement.js";
import type { Bellone } from "../../unit.js";
import { tokenId, type S3 } from "../../parameters.js";

export function spawn(battle: State, owner: Bellone, journey: Journey, attributes: S3["bond"]) {
    const tile = journey.origin;
    if (at(battle.battlefield, tile)?.occupant) {
        return { state: battle, value: null };
    }

    const definition = {
        id: tokenId,
        first: journey.first,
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
                { id: "bellone/bond", group: null, value: { allows: () => false } },
            ],
            refund: null,
            retreatRestrictions: [
                { id: "bellone/bond", group: null, value: { allows: () => false } },
            ],
        },
        offense: capabilities.offense(attributes.attack),
        vitality: capabilities.vitality(attributes),
        hooks: Hooks.empty().set(units.entered, {
            id: "bellone/bond",
            priority: 0,
            invoke(battle, unit) {
                if (hasTargetable(unit)) {
                    const host = ref(unit);

                    for (const effect of [
                        invincible,
                        isolate,
                        stunImmunity,
                        frozenImmunity,
                        coldImmunity,
                        sleepImmunity,
                    ]) {
                        battle = install(battle, host, effect, {
                            source: host,
                            scopes: [],
                            enabled: true,
                            durable: true,
                            resistable: false,
                            expiration: { type: "INFINITE" },
                        }).state;
                    }
                }

                return { state: battle, value: undefined };
            },
        }),
    } as const;
    const created = units.initialize(battle, {
        definition,
        position: tile,
        initial: { occupancy: { tile, direction: null } },
        hooks: Hooks.empty(),
    });

    const { deployment } = owner.ownership;
    const bond = deployment ? setOwnership(created.value, deployment) : created.value;

    return { state: units.add(created.state, bond), value: ref(bond) };
}
