import type { State as BattleState } from "../../../../core/battle/index.js";
import { effectiveMap, path } from "../../../../core/battlefield/navigation/query.js";
import { Vec2 } from "../../../../core/common/vector.js";
import { duration, install } from "../../../../core/effect/index.js";
import { blockFree } from "../../../../core/effects/abnormal/index.js";
import { Tile, World, type WorldPosition } from "../../../../core/geometry/coordinate.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import { appear, type Presence } from "../../../../core/unit/capability/presence/index.js";
import * as route from "../../../../core/unit/capability/route/index.js";
import { compose, ref, update, type Unit } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

interface Landing {
    readonly position: WorldPosition;
    readonly index: number;
}

function predict(battle: BattleState, self: Unit & route.Route, remaining: number): Landing | null {
    const context = route.activeContext(self);
    const { plan, offset } = context;
    const { navigation } = battle.battlefield;
    const mode = self.locomotion.mode;
    let index = context.index;
    const start = Vec2.sub(self.position, offset);
    let position = start;

    segments: while (remaining > 0) {
        const checkpoint =
            index === context.index && context.current !== null
                ? context.current
                : plan.checkpoints[index];
        if (checkpoint && (checkpoint.type !== "MOVE" || checkpoint.randomizeOffset)) {
            break;
        }

        const goal = checkpoint?.position ?? plan.destination?.position;
        if (goal === undefined) {
            break;
        }

        const origin = World.toTile(position);
        const tiles = path(navigation, mode, origin, goal);
        if (tiles === null) {
            return null;
        }
        for (const tile of tiles) {
            const final = Vec2.equal(tile, goal);
            if (!final && Vec2.equal(tile, origin)) {
                continue;
            }

            const next =
                final && checkpoint
                    ? Vec2.add(Tile.center(tile), checkpoint.offset)
                    : Tile.center(tile);
            const length = Vec2.length(Vec2.sub(next, position));
            if (remaining < length) {
                position = Vec2.lerp(position, next, remaining / length);
                break segments;
            }

            position = next;
            remaining -= length;
        }
        if (!checkpoint) {
            break;
        }

        index++;
    }

    const landing = Vec2.add(position, offset);
    if (
        Vec2.equal(position, start) ||
        !effectiveMap(navigation, mode).get(World.toTile(landing))?.passable
    ) {
        return null;
    }

    return { position: landing, index };
}

export function createBlink({
    distance,
    cooldownTicks,
}: Parameters): action.Definition<object, Landing, route.Route & Presence & Blockable> {
    return {
        id: "blink",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        initialize: (state) => ({ state, value: {} }),
        prepare(state, host) {
            const self = host.get(state)!;

            return {
                state,
                value: self.blockable.relation === null ? null : predict(state, self, distance),
            };
        },
        onStart(battle, host, self) {
            const context = route.activeContext(host.get(battle)!);
            const { position, index } = self.state;
            const move = appear(position);
            battle = update(
                battle,
                host,
                index === context.index
                    ? move
                    : compose(move, route.reassign(ref(context), context.plan, index)),
            );

            if (host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return install(battle, host, blockFree, {
                source: host,
                scopes: [],
                expiration: duration(secondsToTicks(1)),
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
        onTick: (battle, _host, self) => action.finish(battle, ref(self)),
    };
}
