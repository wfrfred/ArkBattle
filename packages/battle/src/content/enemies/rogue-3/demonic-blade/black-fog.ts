import type { State as BattleState } from "../../../../core/battle/index.js";
import { sourceFormula } from "../../../../core/battle/resource/hp/damage/index.js";
import { inCategories, inLayers } from "../../../../core/battle/targeting/index.js";
import { get } from "../../../../core/battlefield/map/map.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import * as effects from "../../../../core/effect/index.js";
import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import { World, type TilePosition } from "../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { hasSide, side } from "../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { all, entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

const trailId = "demonic-blade/trail";
const markId = "demonic-blade/black-fog";

function mark(speed: number): effects.Definition<object, Unit> {
    return {
        id: markId,
        group: { id: markId, type: "UNIQUE" },
        initialize: () => ({}),
        onEnable(battle, self) {
            const target = self.ref.host.get(battle)!;
            if (!side("ALLY")(target) || !actions.hasAction(target)) {
                return battle;
            }

            return update(
                battle,
                ref(target),
                actions.setSpeedContribution({
                    id: `@effect/${self.id}/speed`,
                    group: null,
                    value: [modifier({ addition: speed })],
                }),
            );
        },
        onDisable(battle, self) {
            const target = self.ref.host.get(battle)!;

            return actions.hasAction(target)
                ? update(
                      battle,
                      ref(target),
                      actions.removeSpeedContribution(`@effect/${self.id}/speed`),
                  )
                : battle;
        },
    };
}

interface Fog {
    readonly source: Unit;
    readonly mark: effects.Definition<object, Unit>;
}

interface Field {
    readonly tiles: ReadonlyMap<string, Fog>;
    readonly enemies: PeriodicTimer;
}

function contact(battle: BattleState, target: Unit, tiles: Field["tiles"]) {
    if (
        !living(target) ||
        !isPresent(target) ||
        !inCategories(["DEFAULT"])(target) ||
        !inLayers(["GROUND", "AIR"])(target)
    ) {
        return undefined;
    }

    const fog = tiles.get(World.toTile(target.position).toString());
    if (!fog) {
        return undefined;
    }

    const source = ref(fog.source).get(battle) ?? fog.source;

    return allowsRestrictions(battle, source)(target) ? fog : undefined;
}

const field: effects.Definition<Field, null> = {
    id: "demonic-blade/territory",
    group: { id: "demonic-blade/territory", type: "UNIQUE" },
    initialize: () => ({ tiles: new Map(), enemies: periodic(secondsToTicks(0.3)) }),
    onTick(battle, self) {
        const { timer, triggered } = advance(self.state.enemies, 1);
        battle = effects.setState(battle, ref(self), { ...self.state, enemies: timer });

        for (const host of all(battle).map(ref)) {
            const target = host.get(battle);
            if (
                !target ||
                !hasSide(target) ||
                target.side.value === "NEUTRAL" ||
                (target.side.value === "ENEMY" && !triggered)
            ) {
                continue;
            }

            const fog = contact(battle, target, self.state.tiles);
            const current = effects
                .forHost(battle, host)
                .find((item) => item.definition.id === markId && item.lifecycle !== "ENDING");
            if (current && !fog) {
                battle = effects.remove(battle, ref(current));
            } else if (fog && !current) {
                const source = ref(fog.source);
                battle = effects.install(battle, host, fog.mark, {
                    source: source.get(battle)?.lifecycle === "ACTIVE" ? source : null,
                    scopes: [ref(self)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }
        }

        return battle;
    },
};

function spread(battle: BattleState, [col, row]: TilePosition, fog: Fog) {
    const global = effects.forHost(battle, null).find((item) => item.definition === field);
    if (!global) {
        return battle;
    }

    const current = effects.get(battle, ref(global), field)!;
    const tiles = new Map(current.state.tiles);

    for (let x = col - 1; x <= col + 1; x++) {
        for (let y = row - 1; y <= row + 1; y++) {
            const position: TilePosition = [x, y];
            const tile = get(battle.battlefield.map, position);
            if (tile && tile.state.placement !== "NONE" && !tiles.has(position.toString())) {
                tiles.set(position.toString(), fog);
            }
        }
    }

    return tiles.size === current.state.tiles.size
        ? battle
        : effects.setState(battle, ref(current), { ...current.state, tiles });
}

function trail(fog: Fog): effects.Definition<{ readonly tile: string | null }, Unit> {
    return {
        id: trailId,
        group: null,
        initialize: () => ({ tile: null }),
        onTick(battle, self) {
            const unit = self.ref.host.get(battle)!;
            const tile = World.toTile(unit.position);
            if (!isPresent(unit) || tile.toString() === self.state.tile) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), { tile: tile.toString() });

            return spread(battle, tile, fog);
        },
    };
}

export function blackFog({ speed, attackScale }: Parameters): Hooks {
    const marker = mark(speed);

    return Hooks.empty()
        .set(entered, {
            id: trailId,
            priority: 0,
            invoke(battle, self) {
                const host = ref(self);
                const fog: Fog = { source: self, mark: marker };
                const initial: effects.Initial = {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                };
                battle = effects.install(battle, host, trail(fog), initial).state;
                battle = effects.install(battle, null, field, { ...initial, source: null }).state;

                const unit = host.get(battle);
                if (unit?.lifecycle === "ACTIVE" && isPresent(unit)) {
                    battle = spread(battle, World.toTile(unit.position), fog);
                }

                return { state: battle, value: undefined };
            },
        })
        .set(sourceFormula, {
            id: "demonic-blade/damage-up",
            priority: 0,
            accepts: (battle, { request }) =>
                request.nature !== "LOSS" && hasEffectiveEffect(battle, request.target, marker),
            invoke: (battle, _context, value) => ({
                state: battle,
                value: {
                    ...value,
                    attack: { ...value.attack, multiplier: value.attack.multiplier * attackScale },
                },
            }),
        });
}
