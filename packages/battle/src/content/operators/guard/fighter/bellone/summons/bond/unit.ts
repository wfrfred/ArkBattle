import type { State } from "../../../../../../../core/battle/index.js";
import type { Card } from "../../../../../../../core/battle/deployment/deck/card/index.js";
import { at } from "../../../../../../../core/battlefield/occupancy.js";
import { ref, type Ref } from "../../../../../../../core/common/ref.js";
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
import type { Journey } from "../../card.js";
import { tokenId, type S3 } from "../../parameters.js";

export function spawn(battle: State, owner: Ref<Card>, journey: Journey, attributes: S3["bond"]) {
    const tile = journey.origin;
    if (at(battle.battlefield, tile)?.occupant) {
        return { state: battle, value: null };
    }

    const definition = {
        id: tokenId,
        owner,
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

    const bond = setOwnership(created.value, owner.get(created.state)!.deployment);

    return { state: units.add(created.state, bond), value: ref(bond) };
}
