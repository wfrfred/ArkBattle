import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as maps from "../../../../../core/battlefield/map/map.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import * as effects from "../../../../../core/effect/index.js";
import { bind, sluggish } from "../../../../../core/effects/abnormal/index.js";
import type { TilePosition, WorldPosition } from "../../../../../core/geometry/coordinate.js";
import { Direction, DIRECTIONS } from "../../../../../core/geometry/direction.js";
import { overlaps } from "../../../../../core/geometry/intersection.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { ground, moduleScale, type Trait } from "../attack.js";
import type { Parameters } from "./parameters.js";
import type { Zima } from "./unit.js";

type Fury = NonNullable<Parameters["fury"]>;

interface Wave {
    readonly tiles: readonly TilePosition[];
    readonly visited: ReadonlySet<number>;
    readonly remaining: number;
    readonly due: number;
}

interface Impact {
    readonly trait: Trait;
    readonly fury: Fury;
    readonly scale: number;
    readonly bindTicks: number | null;
    readonly layers: number;
    readonly count: (source: Zima) => number;
}

const firstDelay = secondsToTicks(0.1);
const nextDelay = secondsToTicks(0.125);

export function highlands(battle: BattleState, center: WorldPosition, radius: number) {
    const tiles: TilePosition[] = [];
    const { map } = battle.battlefield;

    for (let y = Math.ceil(center[1] - radius - 0.5); y <= center[1] + radius + 0.5; y++) {
        for (let x = Math.ceil(center[0] - radius - 0.5); x <= center[0] + radius + 0.5; x++) {
            const tile: TilePosition = [x, y];
            if (
                maps.get(map, tile)?.state.elevation === "HIGHLAND" &&
                overlaps(
                    [{ type: "CIRCLE", radius, offset: [0, 0] }],
                    center,
                    { type: "BOX", offset: [0, 0], halfExtents: [0.5, 0.5] },
                    tile,
                )
            ) {
                tiles.push(tile);
            }
        }
    }

    return tiles;
}

function spread(battle: BattleState, wave: Wave): Wave {
    const { map } = battle.battlefield;
    const visited = new Set(wave.visited);
    const tiles: TilePosition[] = [];

    for (const origin of wave.tiles) {
        for (const direction of DIRECTIONS) {
            const tile = Vec2.add(origin, Direction.vector(direction));
            const index = tile[1] * map.columns + tile[0];
            if (!visited.has(index) && maps.get(map, tile)?.state.elevation === "HIGHLAND") {
                tiles.push(tile);
                visited.add(index);
            }
        }
    }

    return { tiles, visited, remaining: wave.remaining - 1, due: battle.tick + nextDelay };
}

export function propagate(
    battle: BattleState,
    host: Ref<Zima>,
    tiles: readonly TilePosition[],
    impact: Impact,
) {
    if (tiles.length === 0) {
        return battle;
    }

    const { fury, trait, bindTicks } = impact;
    const range = fromTiles(fury.range, "RIGHT");
    const control = bindTicks === null ? sluggish : bind;
    const ticks = bindTicks ?? fury.slowTicks;
    const wave: effects.Definition<Wave, Zima> = {
        id: "zima-the-raging-tide/highland",
        group: null,
        initialize: (battle) => ({
            tiles,
            visited: new Set(tiles.map(([x, y]) => y * battle.battlefield.map.columns + x)),
            remaining: impact.layers,
            due: battle.tick + firstDelay,
        }),
        onTick(battle, self) {
            if (battle.tick < self.state.due) {
                return battle;
            }

            const identity = ref(self);
            const next = self.state.remaining > 0 ? spread(battle, self.state) : null;
            if (next !== null) {
                battle = effects.setState(battle, identity, next);
            }
            for (const tile of self.state.tiles) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    identity.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const targets = ground(battle, source, tile, range).map(ref).toArray();
                if (ticks > 0) {
                    for (const target of targets) {
                        if (identity.get(battle)?.lifecycle !== "ACTIVE") {
                            return battle;
                        }

                        battle = effects.install(battle, target, control, {
                            source: host,
                            scopes: [],
                            expiration: effects.duration(ticks),
                            enabled: true,
                            resistable: true,
                            durable: false,
                        }).state;
                    }
                }
                for (const target of targets) {
                    const current = host.get(battle);
                    if (
                        current?.lifecycle !== "ACTIVE" ||
                        identity.get(battle)?.lifecycle !== "ACTIVE"
                    ) {
                        return battle;
                    }
                    if (!canReceiveHp(battle, target)) {
                        continue;
                    }

                    const request = damage.createRequest({
                        source: host,
                        killer: null,
                        target,
                        attackHit: null,
                        applyWay: "NONE",
                        attackType: "SPLASH",
                        parameters: {
                            type: "PHYSICAL",
                            attack: {
                                power: resolveAttack(battle, current),
                                multiplier:
                                    fury.scale *
                                    impact.scale *
                                    moduleScale(trait, impact.count(current)),
                            },
                        },
                    });
                    battle = damage.deal(battle, request).state;
                }
            }

            return next === null || next.tiles.length === 0
                ? effects.remove(battle, identity)
                : battle;
        },
    };

    return effects.install(battle, host, wave, {
        source: host,
        scopes: [],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: false,
    }).state;
}
