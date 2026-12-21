import { relations } from "../../../core/battle/blocking/index.js";
import type { State as BattleState, Result } from "../../../core/battle/index.js";
import * as rng from "../../../core/battle/rng.js";
import * as targeting from "../../../core/battle/targeting/index.js";
import { effectiveMap } from "../../../core/battlefield/navigation/query.js";
import { topK } from "../../../core/common/collection/order.js";
import type { Ref } from "../../../core/common/ref.js";
import { Vec2 } from "../../../core/common/vector.js";
import * as effects from "../../../core/effect/index.js";
import { World, type WorldPosition, type TilePosition } from "../../../core/geometry/coordinate.js";
import { secondsToTicks } from "../../../core/tick.js";
import { all, ref, update, type Unit } from "../../../core/unit/index.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import * as route from "../../../core/unit/capability/route/index.js";
import { isPresent } from "../../../core/unit/capability/presence/index.js";
import { living } from "../../../core/unit/capability/vitality/index.js";
import { hatred } from "../../common/targeting.js";

export type Pursuer = Unit & Sided & route.Route;

export interface PursuitOptions {
    readonly intervalTicks: number;
    readonly layer: "GROUND" | "ALL";
    readonly offset: number;
    readonly preferUnengaged: boolean;
    readonly clearOnMiss: boolean;
    readonly clearOnArrival: boolean;
    readonly fallback: "SELF" | "RANDOM";
}

export interface PursuitState {
    readonly context: Ref<route.Context> | null;
    readonly target: Ref<Unit> | null;
    readonly searchAt: number;
    readonly fallbackAt: number;
}

function select(battle: BattleState, host: Pursuer, options: PursuitOptions) {
    const candidates = all(battle)
        .filter(targeting.damage(host)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(options.layer === "GROUND" ? ["GROUND"] : ["GROUND", "AIR"]));
    const compare = hatred(battle);
    if (!options.preferUnengaged) {
        return topK(candidates, 1, compare)[0];
    }

    const engaged = (unit: Unit) => relations(battle, ref(unit)).length > 0;

    return topK(
        candidates,
        1,
        (left, right) => Number(engaged(left)) - Number(engaged(right)) || compare(left, right),
    )[0];
}

function fallbackTile(
    battle: BattleState,
    host: Pursuer,
    fallback: PursuitOptions["fallback"],
): Result<TilePosition | null> {
    const origin = World.toTile(host.position);
    const map = effectiveMap(battle.battlefield.navigation, host.locomotion.mode);
    if (fallback === "SELF") {
        return { state: battle, value: map.get(origin)?.passable ? origin : null };
    }

    const { tiles, columns } = battle.battlefield.map;
    const candidates: TilePosition[] = [];

    for (let index = 0; index < tiles.size; index++) {
        const { state } = tiles.get(index)!;
        const position: TilePosition = [index % columns, Math.floor(index / columns)];
        if (
            state.elevation === "LOWLAND" &&
            map.get(position)?.passable &&
            !Vec2.equal(position, origin)
        ) {
            candidates.push(position);
        }
    }

    if (!candidates.length) {
        return { state: battle, value: null };
    }

    const draw = rng.int(battle, candidates.length);

    return { state: draw.state, value: candidates[draw.value]! };
}

function pursue(
    battle: BattleState,
    self: effects.Effect<PursuitState, Pursuer>,
    options: PursuitOptions,
): BattleState {
    const { context, searchAt } = self.state;
    const current = context?.get(battle)?.current;
    const host = self.ref.host.get(battle);
    if (host?.lifecycle !== "ACTIVE" || !context || current?.type !== "TRACE") {
        return battle;
    }

    let { target, fallbackAt } = self.state;
    const previous = target?.get(battle);
    if (
        !previous ||
        !living(previous) ||
        !isPresent(previous) ||
        (options.clearOnArrival && current.reached)
    ) {
        target = null;
    }

    const search = battle.tick >= searchAt;
    if (search) {
        const next = select(battle, host, options);
        if (next || options.clearOnMiss) {
            target = next ? ref(next) : null;
        }
    }

    const enemy = target?.get(battle);
    if (enemy) {
        const tile = World.toTile(enemy.position);
        if (!Vec2.equal(tile, current.position) || (search && current.reached)) {
            battle = update(battle, self.ref.host, route.setTraceTarget(context, tile));
        }
    } else if (battle.tick >= fallbackAt) {
        const next = fallbackTile(battle, host, options.fallback);
        battle = next.value
            ? update(next.state, self.ref.host, route.setTraceTarget(context, next.value))
            : next.state;
        fallbackAt = battle.tick + secondsToTicks(5);
    }

    return search || target !== self.state.target || fallbackAt !== self.state.fallbackAt
        ? effects.setState(battle, effects.ref(self), {
              context,
              target,
              fallbackAt,
              searchAt: search ? battle.tick + options.intervalTicks : searchAt,
          })
        : battle;
}

export function pursuit(options: PursuitOptions): effects.Definition<PursuitState, Pursuer> {
    const id = "enemy/pursuit";

    return {
        id,
        group: { id, type: "UNIQUE" },
        initialize: () => ({ context: null, target: null, searchAt: 0, fallbackAt: 0 }),
        onEnable(battle, self) {
            const host = self.ref.host;
            const tile = World.toTile(host.get(battle)!.position);
            let offset: WorldPosition = [0, 0];
            if (options.offset > 0) {
                const x = rng.next(battle);
                const y = rng.next(x.state);
                battle = y.state;
                offset = [(x.value * 2 - 1) * options.offset, (y.value * 2 - 1) * options.offset];
            }

            const added = route.setAlternative(battle, host, {
                alwaysCheckCurrentPoint: false,
                offset,
                plan: {
                    startPosition: tile,
                    checkpoints: [{ type: "TRACE", position: tile, reached: false }],
                    destination: null,
                },
            });
            const reference = effects.ref(self);
            battle = effects.setState(added.state, reference, {
                context: added.value,
                target: null,
                searchAt: battle.tick,
                fallbackAt: battle.tick,
            });

            return pursue(battle, reference.get(battle)!, options);
        },
        onTick: (battle, self) => pursue(battle, self, options),
        onDisable: (battle, self) =>
            self.state.context
                ? update(battle, self.ref.host, route.removeContext(self.state.context))
                : battle,
    };
}
