import type { State as BattleState } from "../../../../../core/battle/index.js";
import { sourceOutput } from "../../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { get } from "../../../../../core/battlefield/map/map.js";
import { includesMode } from "../../../../../core/battlefield/map/navigation.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import * as effects from "../../../../../core/effect/index.js";
import { shelter } from "../../../../../core/effects/protection/index.js";
import { World, type TilePosition } from "../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasProfession, side } from "../../../../../core/unit/capability/classification/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, entered, update, type Unit } from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

export type Farm = NonNullable<Parameters["farm"]>;

export type Tiles = ReadonlySet<string>;

export function extend(
    battle: BattleState,
    tiles: Tiles,
    target: Unit,
    offsets: readonly TilePosition[],
    mode: "SOW" | "LISTEN",
): Tiles {
    const origin = World.toTile(target.position);
    let next: Set<string> | undefined;

    for (const offset of offsets) {
        const position = Vec2.add(origin, offset);
        const tile = get(battle.battlefield.map, position);
        if (tile === undefined || tiles.has(position.toString())) {
            continue;
        }
        if (
            mode === "SOW" &&
            tile.state.placement === "NONE" &&
            !includesMode(tile.state.passability, "WALK")
        ) {
            continue;
        }

        next ??= new Set(tiles);
        next.add(position.toString());
    }

    return next ?? tiles;
}

const farmland: effects.Definition<Tiles, Unit> = {
    id: "shu/farmland",
    group: null,
    initialize: () => new Set(),
};

function fields(battle: BattleState, host: Ref<Unit>) {
    const effect = effects
        .forHost(battle, host)
        .find((self) => self.definition === farmland && self.lifecycle === "ACTIVE");

    return effect === undefined ? undefined : effects.get(battle, ref(effect), farmland);
}

export function sown(battle: BattleState, host: Ref<Unit>): Tiles {
    return fields(battle, host)?.state ?? new Set();
}

function sow(battle: BattleState, host: Ref<Unit>, target: Unit, offsets: readonly TilePosition[]) {
    const self = fields(battle, host);
    if (self === undefined) {
        return battle;
    }

    const tiles = extend(battle, self.state, target, offsets, "SOW");

    return tiles === self.state ? battle : effects.setState(battle, ref(self), tiles);
}

function benefits(farm: Farm, scale: number) {
    type Recipient = Unit & vitality.Vitality;

    const regeneration: effects.Definition<object, Recipient> = {
        id: "shu/regeneration",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("recoverySpeed", {
                    id: `@effect/${self.id}/recovery`,
                    group: null,
                    value: [modifier({ addition: farm.recovery * scale })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("recoverySpeed", `@effect/${self.id}/recovery`),
            ),
    };

    return contactAura(
        "shu/farm",
        effects.composeEffect(regeneration, [shelter(farm.shelter * scale)]),
        (battle, source: Unit) => {
            const tiles = sown(battle, ref(source));

            return all(battle)
                .filter(side("ALLY"))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    (target) =>
                        hasProfession(target) && target.definition.profession.base !== "TRAP",
                )
                .filter(allowsRestrictions(battle, source))
                .filter((target) => tiles.has(World.toTile(target.position).toString()));
        },
        (_battle, _source, target): target is Recipient => vitality.living(target),
    );
}

export function createFarm(farm: Farm) {
    const normal = benefits(farm, 1);
    const hooks = Hooks.empty()
        .set(entered, {
            id: farmland.id,
            priority: 0,
            invoke(battle, self) {
                const host = ref(self);
                const initial: effects.Initial = {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: false,
                    resistable: false,
                };
                const planted = effects.install(battle, host, farmland, initial);
                battle = planted.state;

                if (planted.value !== null && planted.value.get(battle)?.lifecycle === "ACTIVE") {
                    battle = sow(battle, host, host.get(battle)!, farm.born);
                    battle = effects.install(battle, host, normal, {
                        ...initial,
                        scopes: [planted.value],
                    }).state;
                }

                return { state: battle, value: undefined };
            },
        })
        .set(sourceOutput, {
            id: farmland.id,
            priority: 0,
            invoke(battle, { request }, amount) {
                const target = request.target.get(battle);
                if (request.source !== null && target !== undefined) {
                    battle = sow(battle, request.source, target, farm.cross);
                }

                return { state: battle, value: amount };
            },
        });

    return { hooks, normal, farm };
}

export function boostFarm({ normal, farm }: ReturnType<typeof createFarm>, scale: number) {
    const boosted = benefits(farm, scale);

    return {
        boosted,
        enableNormal(battle: BattleState, host: Ref<Unit>, enabled: boolean) {
            const aura = effects.forHost(battle, host).find((self) => self.definition === normal);

            return aura === undefined ? battle : effects.setEnabled(battle, ref(aura), enabled);
        },
    };
}
