import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as rng from "../../../../core/battle/rng.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { distance } from "../../../../core/battlefield/navigation/query.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import { Vec2 } from "../../../../core/common/vector.js";
import * as effects from "../../../../core/effect/index.js";
import { silence } from "../../../../core/effects/abnormal/index.js";
import { invincible } from "../../../../core/effects/protection/index.js";
import { World, type TilePosition } from "../../../../core/geometry/coordinate.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { hasSide, type Sided } from "../../../../core/unit/capability/classification/index.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import * as route from "../../../../core/unit/capability/route/index.js";
import {
    allowsRestrictions,
    hasTargetable,
    type Targetable,
} from "../../../../core/unit/capability/targetable/capability.js";
import { living, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { compose, ref, update, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { circle } from "../../common/aura.js";
import { enemyIds } from "./parameters.js";

const hit: effects.Definition<object, Unit & Vitality> = {
    id: "hunter-spring/collision",
    group: null,
    initialize: () => ({}),
    onEnable(battle, self) {
        const spring = self.source?.get(battle);
        if (!spring || !hasOffense(spring)) {
            return battle;
        }

        return damage.deal(
            battle,
            damage.createRequest({
                source: ref(spring),
                target: self.ref.host,
                attackHit: null,
                applyWay: "NONE",
                parameters: { type: "PHYSICAL", attack: { power: resolveAttack(battle, spring) } },
            }),
        ).state;
    },
};

const contact = contactAura(
    "hunter-spring/contact",
    hit,
    circle(0.35),
    (battle, source, target): target is Unit & Vitality =>
        targeting.damage(source)(battle)(target) &&
        targeting.inCategories(["DEFAULT"])(target) &&
        targeting.inLayers(["GROUND", "AIR"])(target),
);

type Chaser = Unit & Sided & Targetable & route.Route & actions.ActionCapability;

function destination(battle: BattleState, owner: Chaser, hunter: Ref<Unit>) {
    const target = hunter.get(battle);
    if (
        !target ||
        !living(target) ||
        !isPresent(target) ||
        !hasSide(target) ||
        target.side.value !== owner.side.value ||
        !hasTargetable(target) ||
        !allowsRestrictions(battle, owner)(target)
    ) {
        return null;
    }

    const from = World.toTile(owner.position);
    const goal = World.toTile(target.position);
    const cost = (tile: TilePosition) =>
        distance(battle.battlefield.navigation, owner.locomotion.mode, from, tile);
    if (cost(goal) !== null) {
        return goal;
    }

    let best: TilePosition | null = null;
    let nearest = Infinity;

    for (const delta of [
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, 0],
    ] as const) {
        const tile = Vec2.add(goal, delta);
        const length = cost(tile);
        if (length !== null && length < nearest) {
            nearest = length;
            best = tile;
        }
    }

    return best;
}

interface Trace {
    readonly context: Ref<route.Context> | null;
    readonly searchAt: number;
    readonly tile: TilePosition;
}

const id = "hunter-spring/chase";

export function chasing(battle: BattleState, host: Ref<Unit>) {
    return effects
        .forHost(battle, host)
        .some((effect) => effect.definition.id === id && effect.lifecycle === "ACTIVE");
}

interface Pursuit {
    readonly interval: number;
    readonly threshold: number;
}

const pursuit = new Map<string, Pursuit>([
    [enemyIds[0], { interval: secondsToTicks(0.25), threshold: 0.25 }],
    [enemyIds[1], { interval: secondsToTicks(1), threshold: 0.25 }],
    [enemyIds[2], { interval: secondsToTicks(1), threshold: 0.8 }],
]);

function approach(trace: Ref<route.Context>, threshold: number): locomotion.Restriction {
    return {
        allows(battle, { self }) {
            const context = trace.get(battle);
            if (!context || context.current?.type !== "TRACE") {
                return true;
            }

            const goal = Vec2.add(context.current.position, context.offset);

            return Vec2.distanceSquared(self.position, goal) > threshold ** 2;
        },
    };
}

function chase(
    hunter: Ref<Unit>,
    goal: TilePosition,
    { interval, threshold }: Pursuit,
): effects.Definition<Trace, Chaser> {
    return {
        id,
        group: { id, type: "UNIQUE" },
        initialize: () => ({ context: null, searchAt: 0, tile: goal }),
        onEnable(battle, self) {
            const host = self.ref.host;
            const tile = World.toTile(host.get(battle)!.position);
            const x = rng.next(battle);
            const y = rng.next(x.state);
            const added = route.addOverride(y.state, host, {
                priority: 0,
                alwaysCheckCurrentPoint: false,
                offset: [(x.value * 2 - 1) * 0.4, (y.value * 2 - 1) * 0.4],
                plan: {
                    startPosition: tile,
                    checkpoints: [{ type: "TRACE", position: goal, reached: false }],
                    destination: null,
                },
            });
            battle = effects.setState(added.state, ref(self), {
                context: added.value,
                searchAt: battle.tick + interval,
                tile,
            });
            battle = update(
                battle,
                host,
                compose(
                    actions.setRestriction({ id, group: null, value: { allows: () => false } }),
                    locomotion.setSpeedContribution({
                        id,
                        group: null,
                        value: [modifier({ multiplier: 8 })],
                    }),
                    locomotion.setRestriction({
                        id,
                        group: null,
                        value: approach(added.value, threshold),
                    }),
                ),
            );

            return actions.cancelForUnit(battle, host, id);
        },
        onTick(battle, self) {
            const { context, searchAt, tile } = self.state;
            const owner = self.ref.host.get(battle)!;
            const current = World.toTile(owner.position);
            if (!context || (battle.tick < searchAt && Vec2.equal(current, tile))) {
                return battle;
            }

            const next = destination(battle, owner, hunter);
            if (!next) {
                return effects.remove(battle, ref(self), "NO_TARGET");
            }

            battle = effects.setState(battle, ref(self), {
                context,
                searchAt: battle.tick < searchAt ? searchAt : battle.tick + interval,
                tile: current,
            });

            return battle.tick < searchAt
                ? battle
                : update(battle, self.ref.host, route.setTraceTarget(context, next));
        },
        onDisable(battle, self) {
            const restore = compose(
                actions.removeRestriction(id),
                locomotion.removeSpeedContribution(id),
                locomotion.removeRestriction(id),
            );

            return update(
                battle,
                self.ref.host,
                self.state.context
                    ? compose(restore, route.removeContext(self.state.context))
                    : restore,
            );
        },
    };
}

export function startChase(
    battle: BattleState,
    spring: Ref<Unit>,
    hunter: Ref<Unit>,
    durationTicks: number,
): BattleState {
    const owner = spring.get(battle);
    if (
        !owner ||
        !living(owner) ||
        !isPresent(owner) ||
        !hasSide(owner) ||
        !hasTargetable(owner) ||
        !route.hasRoute(owner) ||
        !actions.hasAction(owner)
    ) {
        return battle;
    }

    const profile = pursuit.get(owner.definition.id);
    const goal = destination(battle, owner, hunter);
    if (!profile || !goal) {
        return battle;
    }

    const mode = effects.composeEffect(chase(hunter, goal, profile), [
        invincible,
        silence,
        contact,
    ]);

    return effects.install(battle, ref(owner), mode, {
        source: spring,
        scopes: [hunter],
        expiration: effects.duration(durationTicks),
        enabled: true,
        resistable: false,
        durable: false,
    }).state;
}
