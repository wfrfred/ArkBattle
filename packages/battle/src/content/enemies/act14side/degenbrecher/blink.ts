import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { effectiveMap, path } from "../../../../core/battlefield/navigation/query.js";
import type { Ref } from "../../../../core/common/ref.js";
import { Vec2 } from "../../../../core/common/vector.js";
import * as effects from "../../../../core/effect/index.js";
import { blockFree, silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { Tile, World, type WorldPosition } from "../../../../core/geometry/coordinate.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { appear, type Presence } from "../../../../core/unit/capability/presence/index.js";
import * as route from "../../../../core/unit/capability/route/index.js";
import {
    canReceiveHp,
    living,
    type Vitality,
} from "../../../../core/unit/capability/vitality/index.js";
import { compose, ref, update, type Unit } from "../../../../core/unit/index.js";
import type { Mode } from "./parameters.js";

interface Landing {
    readonly context: Ref<route.Context>;
    readonly plan: route.Plan;
    readonly position: WorldPosition;
    readonly index: number;
}

export function landing(
    battle: BattleState,
    self: Unit & route.Route,
    distance: number,
): Landing | null {
    const context = route.activeContext(self);
    const { plan, offset } = context;
    const { navigation } = battle.battlefield;
    const { mode } = self.locomotion;
    const start = Vec2.sub(self.position, offset);
    let point = start;
    let index = context.index;

    // 与弑君者相同，只跨已确定的移动段，不预抽后续偏移或越过等待、消失指令。
    segments: while (distance > 0) {
        const step = (index === context.index ? context.current : null) ?? plan.checkpoints[index];
        if (step && (step.type !== "MOVE" || step.randomizeOffset)) {
            break;
        }

        const goal = step?.position ?? plan.destination?.position;
        if (!goal) {
            break;
        }

        const origin = World.toTile(point);
        const tiles = path(navigation, mode, origin, goal);
        if (!tiles) {
            return null;
        }
        for (const tile of tiles) {
            const last = Vec2.equal(tile, goal);
            if (!last && Vec2.equal(tile, origin)) {
                continue;
            }

            const center = Tile.center(tile);
            const next = last && step ? Vec2.add(center, step.offset) : center;
            const length = Vec2.length(Vec2.sub(next, point));
            if (length > distance) {
                point = Vec2.lerp(point, next, distance / length);
                break segments;
            }

            point = next;
            distance -= length;
        }
        if (!step) {
            break;
        }

        index++;
    }

    const position = Vec2.add(point, offset);

    return !Vec2.equal(point, start) &&
        effectiveMap(navigation, mode).get(World.toTile(position))?.passable
        ? { context: ref(context), plan, position, index }
        : null;
}

export function blinkAttack(blink: Mode["blink"]) {
    const delayed: effects.Definition<object, Unit & Vitality> = {
        id: "degenbrecher/blink-damage",
        group: null,
        initialize: () => ({}),
        onEnd(battle, self, reason) {
            const source = self.source?.get(battle);
            const target = self.ref.host;
            if (
                reason !== "EXPIRED" ||
                source?.lifecycle !== "ACTIVE" ||
                !hasOffense(source) ||
                !canReceiveHp(battle, target)
            ) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: self.source,
                    target,
                    attackHit: null,
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power: resolveAttack(battle, source),
                            multiplier: blink.scale,
                        },
                    },
                }),
            ).state;
        },
    };

    const action: actions.Definition<object, Landing, route.Route & Presence & Blockable> = {
        id: blink.id,
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: blink.cooldownTicks },
        initialize: (state) => ({ state, value: {} }),
        prepare(state, host) {
            const owner = host.get(state)!;

            return {
                state,
                value: owner.blockable.relation && landing(state, owner, blink.distance),
            };
        },
        onStart(battle, host, self) {
            const blocker = host.get(battle)!.blockable.relation?.blocker;

            for (let i = 0; blocker && i < blink.hits; i++) {
                const target = blocker.get(battle);
                if (!target || !living(target) || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = effects.install(battle, ref(target), delayed, {
                    source: host,
                    scopes: [],
                    expiration: effects.duration(secondsToTicks(0.3)),
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            const owner = host.get(battle);
            if (owner?.lifecycle !== "ACTIVE" || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const { context, plan, position, index } = self.state;
            const current = context.get(battle);
            if (current?.plan !== plan) {
                return battle;
            }

            const move = appear(position);
            battle = update(
                battle,
                host,
                index === current.index
                    ? move
                    : compose(move, route.reassign(context, plan, index)),
            );

            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return effects.install(battle, host, blockFree, {
                source: host,
                scopes: [],
                expiration: effects.duration(secondsToTicks(1)),
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
        onTick: (battle, _host, self) => actions.finish(battle, ref(self)),
    };

    return silenceableAction(action, "BLOCK_START");
}
