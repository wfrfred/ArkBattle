import { calculateOffset } from "../../../../../../../core/battle/blocking/index.js";
import type { State as BattleState } from "../../../../../../../core/battle/index.js";
import { topK } from "../../../../../../../core/common/collection/order.js";
import { get as getTile } from "../../../../../../../core/battlefield/map/map.js";
import { at } from "../../../../../../../core/battlefield/occupancy.js";
import { create as modifier } from "../../../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../../../core/ref.js";
import { Vec2 } from "../../../../../../../core/common/vector.js";
import { install } from "../../../../../../../core/effect/index.js";
import { allyBursts } from "../../../../../../../core/effects/elemental/index.js";
import { healFree } from "../../../../../../../core/effects/protection/index.js";
import { Tile, World, type TilePosition } from "../../../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../../../core/hook.js";
import { blocker, sides } from "../../../../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../../../../core/unit/capability/classification/index.js";
import {
    resolveAttack,
    type Offense,
} from "../../../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../../../core/unit/capability/skill/index.js";
import {
    setContribution,
    type Vitality,
} from "../../../../../../../core/unit/capability/vitality/index.js";
import { compose, update, type Unit } from "../../../../../../../core/unit/index.js";
import * as capabilities from "../../../../../../common/capabilities.js";
import { hatred } from "../../../../../../common/targeting.js";
import { normal as normalSite } from "../../../../../../terrain/condition.js";
import { blockedAttack } from "../../../module.js";
import { groundTargets, pulse } from "../../pulse.js";
import type { Nearl } from "../../unit.js";
import { tokenId, type Parameters } from "./parameters.js";

const order: readonly TilePosition[] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
];

export function selectTile(battle: BattleState, owner: Nearl): TilePosition | null {
    const { tile, direction } = owner.occupancy;
    if (direction === null) {
        return null;
    }

    const candidates = order
        .map((offset) => Vec2.add(tile, Tile.rotate(offset, direction)))
        .filter((position) => {
            const site = getTile(battle.battlefield.map, position)?.state;

            return (
                site !== undefined &&
                (site.placement === "MELEE" || site.placement === "ALL") &&
                (site.siteCondition === null || site.siteCondition === normalSite) &&
                at(battle.battlefield, position)?.occupant == null
            );
        });
    if (candidates.length === 0) {
        return null;
    }

    const eligible = groundTargets(battle, owner).filter((target) =>
        candidates.some((pos) => Vec2.equal(World.toTile(target.position), pos)),
    );
    const preferred = topK(eligible, 1, hatred(battle))[0];

    return preferred === undefined ? candidates[0]! : World.toTile(preferred.position);
}

function appearance(
    { id, sp, pulse: attack }: Parameters,
    owner: Ref<Unit & Offense>,
    combo: boolean,
): Definition<object, object, Sided & Vitality & Offense> {
    const noRecovery = {
        id: "blazing-sun/no-recovery",
        group: null,
        value: [modifier({ finalScaler: 0 })],
    };
    const suppress = compose(
        setContribution("recoverySpeed", noRecovery),
        setContribution("recoveryRatio", noRecovery),
    );

    return {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        onEnter(battle, host) {
            return install(update(battle, host, suppress), host, healFree, {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                resistable: false,
                durable: false,
                enabled: true,
            }).state;
        },
        activation: {
            trigger: "PASSIVE",
            startup: null,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 0 } }),
            onStart(battle, host) {
                const knight = owner.get(battle);
                if (knight?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const swordAttack = resolveAttack(battle, host.get(battle)!);
                const primaryScale =
                    swordAttack === 0
                        ? attack.scale
                        : (attack.scale * resolveAttack(battle, knight)) / swordAttack;

                return pulse(battle, host, owner, attack, combo, primaryScale);
            },
        },
    };
}

export function create(parameters: Parameters, owner: Ref<Unit & Offense>, combo: boolean) {
    const { attributes, groupTags, blockedScale } = parameters;

    return {
        id: tokenId,
        ownership: {},
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: groupTags, filters: [] },
        targetable: capabilities.targetable("DEFAULT", "CREATION_ORDER", attributes.taunt),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        occupancy: { slot: "OCCUPANT" },
        deployable: {
            placement: "MELEE",
            placementRestrictions: [],
            retreatRestrictions: [],
            refund: null,
        },
        blocker: {
            calculateOffset,
            capacity: attributes.blockCapacity,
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
        skill: { definition: appearance(parameters, owner, combo) },
        hooks: blockedScale === null ? Hooks.empty() : blockedAttack(blockedScale),
    } as const;
}
