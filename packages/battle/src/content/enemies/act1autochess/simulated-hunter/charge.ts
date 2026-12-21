import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as rng from "../../../../core/battle/rng.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { get } from "../../../../core/battlefield/map/map.js";
import { distance } from "../../../../core/battlefield/navigation/query.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import { Vec2 } from "../../../../core/common/vector.js";
import * as effects from "../../../../core/effect/index.js";
import { blockFree } from "../../../../core/effects/abnormal/index.js";
import { World, type TilePosition } from "../../../../core/geometry/coordinate.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../core/tick.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { hasOccupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import * as route from "../../../../core/unit/capability/route/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { compose, ref, update, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { circle } from "../../common/aura.js";
import { highestDefense, targets } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { SimulatedHunter } from "./unit.js";

const id = "simulated-hunter/charge";

export function charging(battle: BattleState, host: Ref<Unit>) {
    return effects
        .forHost(battle, host)
        .some((effect) => effect.definition.id === id && effect.lifecycle === "ACTIVE");
}

function lowland(battle: BattleState, unit: Unit) {
    const tile = hasOccupancy(unit) ? unit.occupancy.tile : World.toTile(unit.position);
    const state = get(battle.battlefield.map, tile)?.state;

    return (
        state?.elevation === "LOWLAND" && (state.placement === "MELEE" || state.placement === "ALL")
    );
}

function destination(battle: BattleState, owner: SimulatedHunter, target: Unit) {
    const from = World.toTile(owner.position);
    const goal = World.toTile(target.position);
    const cost = (tile: TilePosition) =>
        distance(battle.battlefield.navigation, owner.locomotion.mode, from, tile);
    if (cost(goal) !== null) {
        return goal;
    }

    let best = goal;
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

function collision(multiplier: number) {
    const hit: effects.Definition<object, Unit & Vitality> = {
        id: "simulated-hunter/collision",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const owner = self.source?.get(battle);
            if (!owner || !hasOffense(owner)) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: ref(owner),
                    target: self.ref.host,
                    attackHit: null,
                    applyWay: "NONE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: resolveAttack(battle, owner), multiplier },
                    },
                }),
            ).state;
        },
    };

    return contactAura(
        "simulated-hunter/contact",
        hit,
        circle(0.35),
        (battle, source, target): target is Unit & Vitality =>
            targeting.damage(source)(battle)(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target),
    );
}

interface Trace {
    readonly context: Ref<route.Context> | null;
    readonly searchAt: number;
}

function trace(target: Ref<Unit>, speedBonus: number): effects.Definition<Trace, SimulatedHunter> {
    const interval = secondsToTicks(0.3);

    return {
        id: "simulated-hunter/trace",
        group: null,
        initialize: (battle) => ({ context: null, searchAt: battle.tick }),
        onEnable(battle, self) {
            const host = self.ref.host;
            const owner = host.get(battle)!;
            const victim = target.get(battle);
            if (!victim) {
                return battle;
            }

            const x = rng.next(battle);
            const y = rng.next(x.state);
            const added = route.addOverride(y.state, host, {
                plan: {
                    startPosition: World.toTile(owner.position),
                    checkpoints: [
                        {
                            type: "TRACE",
                            position: destination(battle, owner, victim),
                            reached: false,
                        },
                    ],
                    destination: null,
                },
                offset: [(x.value * 2 - 1) * 0.4, (y.value * 2 - 1) * 0.4],
                alwaysCheckCurrentPoint: false,
                priority: 0,
            });
            battle = effects.setState(added.state, ref(self), {
                context: added.value,
                searchAt: battle.tick + interval,
            });

            return update(
                battle,
                host,
                locomotion.setSpeedContribution({
                    id: `@effect/${self.id}/speed`,
                    group: null,
                    value: [modifier({ addition: perSecondToPerTick(speedBonus) })],
                }),
            );
        },
        onTick(battle, self) {
            const { context, searchAt } = self.state;
            const path = context?.get(battle);
            if (!context || path?.current?.type !== "TRACE") {
                return battle;
            }

            const owner = self.ref.host.get(battle)!;
            const victim = target.get(battle);
            if (!victim || !isPresent(victim)) {
                // 丢失锁定只结束追踪，冲锋模式仍由原期限结束。
                return update(battle, self.ref.host, route.removeContext(context));
            }

            const goal = Vec2.add(path.current.position, path.offset);
            if (Vec2.distanceSquared(owner.position, goal) <= 0.4 ** 2) {
                return effects.remove(battle, self.componentOf!, "REACHED");
            }
            if (battle.tick < searchAt) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), {
                context,
                searchAt: battle.tick + interval,
            });

            return update(
                battle,
                self.ref.host,
                route.setTraceTarget(context, destination(battle, owner, victim)),
            );
        },
        onDisable(battle, self) {
            const speed = locomotion.removeSpeedContribution(`@effect/${self.id}/speed`);

            return update(
                battle,
                self.ref.host,
                self.state.context
                    ? compose(speed, route.removeContext(self.state.context))
                    : speed,
            );
        },
    };
}

export function charge(battle: BattleState, owner: SimulatedHunter, skill: Parameters["charge"]) {
    const candidates = targets(battle, owner)
        .filter(targeting.inLayers(["GROUND"]))
        .filter((unit) => lowland(battle, unit));
    const [target] = highestDefense(battle, candidates);
    if (!target) {
        return battle;
    }

    const mode: effects.Definition<object, SimulatedHunter> = {
        id,
        group: null,
        initialize: () => ({}),
    };
    const definition = effects.composeEffect(mode, [
        blockFree,
        collision(skill.multiplier),
        trace(target, skill.speedBonus),
    ]);

    return effects.install(battle, ref(owner), definition, {
        source: ref(owner),
        scopes: [],
        expiration: effects.duration(skill.durationTicks),
        enabled: true,
        resistable: false,
        durable: false,
    }).state;
}
