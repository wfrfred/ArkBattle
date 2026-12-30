import type { State as BattleState } from "../../../../../../../core/battle/index.js";
import { calculateOffset } from "../../../../../../../core/battle/blocking/index.js";
import { get as getTile } from "../../../../../../../core/battlefield/map/map.js";
import { at } from "../../../../../../../core/battlefield/occupancy.js";
import { Vec2 } from "../../../../../../../core/common/vector.js";
import { Tile, type TilePosition } from "../../../../../../../core/geometry/coordinate.js";
import { install } from "../../../../../../../core/effect/index.js";
import { allyBursts } from "../../../../../../../core/effects/elemental/index.js";
import { healFree } from "../../../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../../../core/hook.js";
import { blocker, sides } from "../../../../../../../core/unit/capability/blocking/index.js";
import type { Occupancy } from "../../../../../../../core/unit/capability/occupancy/index.js";
import { entered, initialize, ref } from "../../../../../../../core/unit/index.js";
import { normal as normalSite } from "../../../../../../terrain/condition.js";
import * as capabilities from "../../../../../../common/capabilities.js";
import { createMeleeAttack } from "../../../../../common/attack.js";
import { blockedFragile } from "../../../module.js";
import { timing } from "../../attack.js";
import { tokenId, type Parameters } from "../../parameters.js";
import { trembleBonus } from "../../talent.js";

type Vow = Extract<Parameters["skill"], { type: "S3" }>["vow"];

export function create({ attributes, range, fragile, trembleScale }: Vow) {
    const hooks = Hooks.empty()
        .set(entered, {
            id: "golden-vow/heal-free",
            priority: 0,
            invoke(battle, self) {
                const host = ref(self);

                return {
                    state: install(battle, host, healFree, {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        resistable: false,
                        durable: false,
                        enabled: true,
                    }).state,
                    value: undefined,
                };
            },
        })
        .merge(blockedFragile("GENERAL", fragile))
        .merge(trembleBonus(trembleScale));

    return {
        id: tokenId,
        ownership: {},
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: [], filters: [] },
        targetable: capabilities.targetable("DEFAULT", "CREATION_ORDER", attributes.taunt),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        facing: { restrictions: [] },
        occupancy: { slot: "OCCUPANT" },
        range: { tiles: range },
        blocker: {
            calculateOffset,
            capacity: attributes.blockCapacity,
            rule: blocker.ground,
            restrictions: [{ id: "blocking/sides", group: null, value: sides("ENEMY") }],
        },
        deployable: {
            placement: "MELEE",
            placementRestrictions: [],
            retreatRestrictions: [],
            refund: null,
        },
        vitality: capabilities.vitality(attributes),
        offense: capabilities.offense(attributes.attack),
        elemental: capabilities.elemental({
            maxEp: 1000,
            elementResistance: 0,
            damageResistance: 0,
            bursts: allyBursts,
        }),
        action: {
            ...capabilities.actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: "normal-attack",
            definitions: [
                createMeleeAttack({ id: "normal-attack", damageType: "TRUE", timing: timing(15) }),
            ],
        },
        hooks,
    } as const;
}

export function prepare(
    battle: BattleState,
    definition: ReturnType<typeof create>,
    owner: Occupancy["occupancy"],
    offset: TilePosition,
) {
    const tile = Vec2.add(owner.tile, offset);
    const site = getTile(battle.battlefield.map, tile)?.state;
    if (
        site?.elevation !== "LOWLAND" ||
        (site.placement !== "MELEE" && site.placement !== "ALL") ||
        (site.siteCondition !== null && site.siteCondition !== normalSite) ||
        at(battle.battlefield, tile)?.occupant != null
    ) {
        return null;
    }

    return initialize(battle, {
        definition,
        position: Tile.center(tile),
        hooks: Hooks.empty(),
        initial: {
            occupancy: { tile, direction: owner.direction },
            facing: { direction: owner.direction === "LEFT" ? "LEFT" : "RIGHT" },
        },
    });
}
