import type { State } from "../../../../../core/battle/index.js";
import { int } from "../../../../../core/battle/rng.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import * as observers from "../../../../../core/battle/unit-hook.js";
import { get } from "../../../../../core/battlefield/map/map.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import * as effects from "../../../../../core/effect/index.js";
import { applyParalysis } from "../../../../../core/effects/abnormal/index.js";
import { invisibleRestriction } from "../../../../../core/effects/visibility.js";
import { World, type TilePosition } from "../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { hasSide, type Sided } from "../../../../../core/unit/capability/classification/index.js";
import { hasRoute } from "../../../../../core/unit/capability/route/index.js";
import { entered, ref, type Unit } from "../../../../../core/unit/index.js";

function nearest(battle: State, origin: TilePosition) {
    const { map } = battle.battlefield;
    let minimum = Infinity;
    const choices: TilePosition[] = [];

    for (const { type, position } of map.markers) {
        if (type !== "START" || get(map, position)?.state.elevation !== "LOWLAND") {
            continue;
        }

        const [x, y] = Vec2.sub(position, origin);
        const distance = Math.abs(x) + Math.abs(y);
        if (distance < minimum) {
            choices.length = 0;
            minimum = distance;
        }
        if (distance === minimum) {
            choices.push(position);
        }
    }
    if (choices.length < 2) {
        return { state: battle, value: choices[0] };
    }

    const draw = int(battle, choices.length);

    return { state: draw.state, value: choices[draw.value] };
}

type Host = Unit & Sided;

function eligible(battle: State, source: Host, target: Unit, delayed: boolean) {
    return (
        targeting.damage(source, (r) => delayed && r === invisibleRestriction)(battle)(target) &&
        targeting.inCategories(["DEFAULT"])(target) &&
        targeting.inLayers(["GROUND", "AIR"])(target)
    );
}

function watcher(tile: TilePosition): effects.Definition<object, Host> {
    return {
        id: "mantra/entrance",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            observers.setHook(battle, observers.entered, {
                id: `@effect/${self.id}/birth`,
                priority: 0,
                invoke(current, unit) {
                    const host = self.ref.host;
                    const source = host.get(current);
                    if (
                        source?.lifecycle !== "ACTIVE" ||
                        !hasRoute(unit) ||
                        !Vec2.equal(unit.route.main.plan.startPosition, tile) ||
                        !Vec2.equal(World.toTile(unit.position), tile) ||
                        !eligible(current, source, unit, false)
                    ) {
                        return { state: current, value: undefined };
                    }

                    const target = ref(unit);
                    const delay = effects.install(
                        current,
                        target,
                        {
                            id: "mantra/entrance-delay",
                            group: null,
                            initialize: () => ({}),
                            onEnd(next, _effect, reason) {
                                const victim = target.get(next);

                                return reason === "EXPIRED" &&
                                    victim?.lifecycle === "ACTIVE" &&
                                    eligible(next, host.get(next) ?? source, victim, true)
                                    ? applyParalysis(next, target, 1)
                                    : next;
                            },
                        },
                        {
                            source: host,
                            scopes: [],
                            resistable: false,
                            durable: false,
                            enabled: true,
                            expiration: {
                                type: "DEADLINE",
                                tick: current.tick + secondsToTicks(0.1),
                            },
                        },
                    );

                    return { state: delay.state, value: undefined };
                },
            }),
        onDisable: (battle, self) =>
            observers.removeHook(battle, observers.entered, `@effect/${self.id}/birth`),
    };
}

export function entrance(): Hooks {
    return Hooks.empty().set(entered, {
        id: "mantra/entrance",
        priority: 0,
        invoke(battle, unit) {
            if (!hasSide(unit)) {
                return { state: battle, value: undefined };
            }

            const selection = nearest(battle, World.toTile(unit.position));
            if (selection.value === undefined) {
                return { state: selection.state, value: undefined };
            }

            const host = ref(unit);

            return {
                state: effects.install(selection.state, host, watcher(selection.value), {
                    source: host,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    enabled: true,
                    expiration: { type: "INFINITE" },
                }).state,
                value: undefined,
            };
        },
    });
}
