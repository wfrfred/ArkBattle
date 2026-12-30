import { calculateOffset } from "../../../../../../core/battle/blocking/index.js";
import { supply } from "../../../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../../core/battle/deployment/deck/index.js";
import type { State } from "../../../../../../core/battle/index.js";
import { get } from "../../../../../../core/battlefield/map/map.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import { ref } from "../../../../../../core/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { blockFree } from "../../../../../../core/effects/abnormal/index.js";
import { allyBursts } from "../../../../../../core/effects/elemental/index.js";
import { healFree, invincible } from "../../../../../../core/effects/protection/index.js";
import { allyUntargetable } from "../../../../../../core/effects/visibility.js";
import type { TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { containsTile } from "../../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../../core/hook.js";
import { TICKS_PER_SECOND } from "../../../../../../core/tick.js";
import { blocker, sides } from "../../../../../../core/unit/capability/blocking/index.js";
import { hasSide } from "../../../../../../core/unit/capability/classification/index.js";
import {
    hasDeployable,
    type PlacementRestriction,
} from "../../../../../../core/unit/capability/deployable/index.js";
import { hasOccupancy } from "../../../../../../core/unit/capability/occupancy/index.js";
import { hasRange, resolveRangeTiles } from "../../../../../../core/unit/capability/range/index.js";
import { hasTargetable } from "../../../../../../core/unit/capability/targetable/capability.js";
import { hasVitality } from "../../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../../core/unit/index.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { normal } from "../../../../../terrain/condition.js";
import { degeneration } from "../loss.js";
import { tokenId, type Parameters } from "../parameters.js";
import { aura } from "../talent.js";

type Reconstruction = Parameters["reconstruction"];

const permanent = {
    scopes: [],
    enabled: true,
    durable: true,
    resistable: false,
    expiration: { type: "INFINITE" },
} as const;

function zeroBlock() {
    return Hooks.empty().set(units.entered, {
        id: "mon3tr/zero-block",
        priority: 0,
        invoke(battle, self) {
            if (blocker.hasBlocker(self)) {
                battle = units.update(
                    battle,
                    ref(self),
                    blocker.setCapacityContribution({
                        id: "mon3tr/zero-block",
                        group: null,
                        value: [{ type: "ZERO" }],
                    }),
                );
            }

            return { state: battle, value: undefined };
        },
    });
}

function base({ attributes, groupTags }: Reconstruction) {
    return {
        id: tokenId,
        ownership: {},
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: groupTags, filters: [] },
        targetable: capabilities.targetable("DEFAULT", "CREATION_ORDER", attributes.taunt - 1),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        occupancy: { slot: "OCCUPANT" },
        blocker: {
            calculateOffset,
            capacity: 0,
            rule: blocker.ground,
            restrictions: [{ id: "blocking/sides", group: null, value: sides("ENEMY") }],
        },
        vitality: capabilities.vitality(attributes),
        offense: capabilities.offense(attributes.attack),
        elemental: capabilities.elemental({
            maxEp: 1000,
            elementResistance: 0,
            damageResistance: 0,
            bursts: allyBursts,
        }),
    } as const;
}

export function covers(source: units.Unit, tile: TilePosition) {
    return (
        hasOccupancy(source) &&
        hasRange(source) &&
        containsTile(
            source.occupancy.tile,
            resolveRangeTiles(source),
            source.occupancy.direction,
        )(tile)
    );
}

const reconstructionPlacement: PlacementRestriction = {
    allows(field, { owner, destination: { tile, direction } }) {
        const state = get(field.map, tile)?.state;

        return (
            direction === null &&
            owner?.lifecycle === "ACTIVE" &&
            covers(owner, tile) &&
            state?.elevation === "LOWLAND" &&
            (state.placement === "MELEE" || state.placement === "ALL") &&
            (state.siteCondition === null || state.siteCondition === normal)
        );
    },
};

export function create(token: Reconstruction) {
    const bonus = aura(token);
    const loss = degeneration(token.loss, TICKS_PER_SECOND);
    const hooks = zeroBlock()
        .set(units.entered, {
            id: "mon3tr/reconstruction",
            priority: 0,
            invoke(battle, self) {
                if (!hasDeployable(self) || !hasSide(self) || !hasVitality(self)) {
                    return { state: battle, value: undefined };
                }

                const host = ref(self);
                const card = self.deployable.card?.get(battle);
                if (card) {
                    battle = replace(battle, supply.setPaused(card, true));
                }

                const initial = { ...permanent, source: host };
                battle = effects.install(battle, host, blockFree, initial).state;
                battle = effects.install(battle, host, healFree, initial).state;
                battle = effects.install(battle, host, loss, initial).state;

                return {
                    state: effects.install(battle, host, bonus, initial).state,
                    value: undefined,
                };
            },
        })
        .set(units.removed, {
            id: "mon3tr/replenish",
            priority: -1,
            invoke(battle, { unit }) {
                const card = hasDeployable(unit) && unit.deployable.card?.get(battle);
                if (card) {
                    battle = replace(battle, supply.recharge(supply.setPaused(card, false), 1));
                }

                return { state: battle, value: undefined };
            },
        });

    return {
        ...base(token),
        action: {
            ...capabilities.actionAttributes(
                token.attributes.attackSpeed,
                token.attributes.baseAttackTime,
            ),
            engagementAttack: null,
            definitions: [],
        },
        deployable: {
            placement: "MELEE",
            placementRestrictions: [
                { id: "mon3tr/reconstruction", group: null, value: reconstructionPlacement },
            ],
            retreatRestrictions: [],
            refund: null,
        },
        hooks,
    } as const;
}

export function initializeMarker(battle: State, tile: TilePosition, token: Reconstruction) {
    if (at(battle.battlefield, tile)?.occupant) {
        return { state: battle, value: null };
    }

    const hooks = zeroBlock().set(units.entered, {
        id: "mon3tr/marker",
        priority: 0,
        invoke(battle, self) {
            if (hasTargetable(self)) {
                const host = ref(self);

                for (const effect of [invincible, allyUntargetable, healFree, blockFree]) {
                    battle = effects.install(battle, host, effect, {
                        ...permanent,
                        source: host,
                    }).state;
                }
            }

            return { state: battle, value: undefined };
        },
    });
    const definition = {
        ...base(token),
        deployable: {
            placement: "ALL",
            placementRestrictions: [
                { id: "mon3tr/marker", group: null, value: { allows: () => false } },
            ],
            refund: null,
            retreatRestrictions: [
                { id: "mon3tr/marker", group: null, value: { allows: () => false } },
            ],
        },
        hooks,
    } as const;

    return units.initialize(battle, {
        definition,
        position: tile,
        initial: { occupancy: { tile, direction: null } },
        hooks: Hooks.empty(),
    });
}
