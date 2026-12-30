import { calculateOffset } from "../../../../../../core/battle/blocking/index.js";
import type { State } from "../../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../../core/ref.js";
import { install } from "../../../../../../core/effect/index.js";
import { allyBursts } from "../../../../../../core/effects/elemental/index.js";
import { healFree } from "../../../../../../core/effects/protection/index.js";
import type { TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../../core/hook.js";
import { blocker, sides } from "../../../../../../core/unit/capability/blocking/index.js";
import * as units from "../../../../../../core/unit/index.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { inheritOwnership } from "../../../../common/summon-owner.js";
import { tokenId, type S2 } from "../parameters.js";

export function belongsTo(unit: units.Unit, owner: Ref<units.Unit>) {
    return (
        unit.definition.id === tokenId &&
        "owner" in unit.definition &&
        unit.definition.owner === owner
    );
}

export function spawn(
    battle: State,
    owner: Ref<units.Unit>,
    tile: TilePosition,
    { attributes, groupTags }: S2["token"],
) {
    const definition = {
        id: tokenId,
        owner,
        side: { value: "ALLY" },
        ownership: {},
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: groupTags, filters: [] },
        targetable: capabilities.targetable("DEFAULT", "CREATION_ORDER", attributes.taunt),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        occupancy: { slot: "OCCUPANT" },
        deployable: {
            placement: "MELEE",
            refund: null,
            placementRestrictions: [],
            retreatRestrictions: [
                {
                    id: "pramanix-the-prerita/protection",
                    group: null,
                    value: { allows: () => false },
                },
            ],
        },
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
        hooks: Hooks.empty().set(units.entered, {
            id: "pramanix-the-prerita/unhealable",
            priority: 0,
            invoke: (battle, self) => ({
                state: install(battle, ref(self), healFree, {
                    source: ref(self),
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: true,
                    resistable: false,
                }).state,
                value: undefined,
            }),
        }),
    } as const;
    const created = units.initialize(battle, {
        definition,
        position: tile,
        initial: { occupancy: { tile, direction: null } },
        hooks: Hooks.empty(),
    });

    const source = owner.get(created.state);

    return units.add(created.state, inheritOwnership(created.value, source));
}

export const cleanup = Hooks.empty().set(units.removing, {
    id: "pramanix-the-prerita/clear-protection",
    priority: 0,
    invoke(battle, { unit }) {
        const tokens = units
            .all(battle)
            .filter((token) => belongsTo(token, ref(unit)))
            .map(ref)
            .toArray();

        for (const token of tokens) {
            battle = units.remove(battle, token, { reason: "EXPIRED" });
        }

        return { state: battle, value: undefined };
    },
});
