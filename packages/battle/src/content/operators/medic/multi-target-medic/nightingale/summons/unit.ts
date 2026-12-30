import { calculateOffset } from "../../../../../../core/battle/blocking/index.js";
import * as effects from "../../../../../../core/effect/index.js";
import { allyBursts } from "../../../../../../core/effects/elemental/index.js";
import { dodge, healFree } from "../../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../../core/hook.js";
import { TICKS_PER_SECOND } from "../../../../../../core/tick.js";
import { blocker, sides } from "../../../../../../core/unit/capability/blocking/index.js";
import { hasVitality } from "../../../../../../core/unit/capability/vitality/index.js";
import { entered, ref } from "../../../../../../core/unit/index.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { periodicMaxHpLoss } from "../../../../../common/effects/hp-loss.js";
import {
    normalSite,
    matchingPlacement,
    lowland,
    noDirection,
} from "../../../../common/summon-placement.js";
import { tokenId, type Parameters } from "../parameters.js";

type Cage = NonNullable<Parameters["cage"]>;

export function create(cage: Cage) {
    const { attributes } = cage;
    const talent = effects.composeEffect(
        {
            id: "nightingale/phantom-decay",
            group: null,
            ...periodicMaxHpLoss(cage.loss, TICKS_PER_SECOND),
        },
        [healFree, dodge(cage.dodge, ["PHYSICAL"])],
    );
    const hooks = Hooks.empty().set(entered, {
        id: "nightingale/phantom",
        priority: 0,
        invoke(battle, self) {
            if (hasVitality(self)) {
                const host = ref(self);
                battle = effects.install(battle, host, talent, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });

    return {
        id: tokenId,
        hooks,
        ownership: {},
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: cage.groupTags, filters: [] },
        layer: { type: "GROUND" },
        targetable: capabilities.targetable("DEFAULT", "CREATION_ORDER", attributes.taunt),
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        occupancy: { slot: "OCCUPANT" },
        blocker: {
            calculateOffset,
            capacity: attributes.blockCapacity,
            rule: blocker.ground,
            restrictions: [{ id: "blocking/sides", group: null, value: sides("ENEMY") }],
        },
        vitality: capabilities.vitality(attributes),
        elemental: capabilities.elemental({
            maxEp: 1000,
            elementResistance: 0,
            damageResistance: 0,
            bursts: allyBursts,
        }),
        offense: capabilities.offense(attributes.attack),
        deployable: {
            placement: cage.position,
            placementRestrictions: [
                normalSite,
                matchingPlacement(cage.position),
                lowland,
                noDirection,
            ],
            retreatRestrictions: [],
            refund: null,
        },
    } as const;
}
