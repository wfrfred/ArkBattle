import type { State as BattleState } from "../../../core/battle/index.js";
import * as rng from "../../../core/battle/rng.js";
import { inCategories, inLayers, inRange } from "../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../core/common/modifier.js";
import type { Ref } from "../../../core/common/ref.js";
import { Vec2 } from "../../../core/common/vector.js";
import * as effects from "../../../core/effect/index.js";
import {
    isFrozen,
    isIsolated,
    isLevitated,
    isSleeping,
    isStunned,
} from "../../../core/effects/abnormal/index.js";
import { hasEffectiveEffect } from "../../../core/effects/abnormal/rules.js";
import { Tile, World } from "../../../core/geometry/coordinate.js";
import { Hooks } from "../../../core/hook.js";
import { filterTag, rank, side } from "../../../core/unit/capability/classification/index.js";
import * as locomotion from "../../../core/unit/capability/locomotion/index.js";
import * as presence from "../../../core/unit/capability/presence/index.js";
import { shiftable } from "../../../core/unit/capability/shifting/index.js";
import * as route from "../../../core/unit/capability/route/index.js";
import {
    allowsRestrictions,
    type Targetable,
} from "../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../core/unit/capability/vitality/index.js";
import { all, ref, tick, update, type Unit } from "../../../core/unit/index.js";
import { hatred } from "../../common/targeting.js";

interface Transport {
    readonly capacity: number;
    readonly excludedMark: string;
    readonly speedPerPassenger: number;
    readonly useHostRoute: boolean;
    readonly appearOnTileCenter: boolean;
    readonly randomOffsetBound: number;
    readonly sortByHatred: boolean;
}

type Carrier = Unit & route.Route;

type Passenger = Unit & route.Route & presence.Presence & Targetable;

const seatId = "enemy/durbus/passenger";

function canBoard(battle: BattleState, carrier: Carrier, options: Transport) {
    const nearby = inRange(carrier.position, [{ type: "CIRCLE", offset: [0, 0], radius: 0.5 }]);
    const selectable = allowsRestrictions(battle, carrier);

    return (unit: Unit): unit is Passenger =>
        unit.ref !== carrier.ref &&
        living(unit) &&
        presence.hasPresence(unit) &&
        presence.isPresent(unit) &&
        side("ENEMY")(unit) &&
        rank(["NORMAL", "ELITE"])(unit) &&
        !filterTag("machine")(unit) &&
        route.hasRoute(unit) &&
        unit.locomotion.mode === "WALK" &&
        inLayers(["GROUND"])(unit) &&
        inCategories(["DEFAULT"])(unit) &&
        nearby(unit) &&
        selectable(unit) &&
        !isIsolated(battle, ref(unit)) &&
        !hasEffectiveEffect(battle, ref(unit), { id: options.excludedMark });
}

function release(
    battle: BattleState,
    carrier: Carrier,
    passenger: Ref<Passenger>,
    options: Transport,
): BattleState {
    const unit = passenger.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    // Reassignment may execute spatial checkpoints. It precedes both offset sampling and appearance.
    if (options.useHostRoute) {
        const { plan, index } = carrier.route.main;
        battle = update(battle, passenger, route.reassign(ref(unit.route.main), plan, index));

        if (passenger.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }
    }

    let position = options.appearOnTileCenter
        ? Tile.center(World.toTile(carrier.position))
        : carrier.position;
    const bound = options.randomOffsetBound;
    if (bound > 0) {
        const x = rng.next(battle);
        const y = rng.next(x.state);
        battle = y.state;
        position = Vec2.add(position, [(2 * x.value - 1) * bound, (2 * y.value - 1) * bound]);
    }

    return update(battle, passenger, presence.appear(position));
}

interface Seat {
    readonly pause: Ref<route.Context> | null;
}

function seat(passenger: Ref<Passenger>, options: Transport): effects.Definition<Seat, Carrier> {
    return {
        id: seatId,
        group: null,
        initialize: () => ({ pause: null }),
        onEnable(battle, self) {
            if (self.state.pause !== null) {
                return battle;
            }

            const host = self.ref.host;
            const carrier = host.get(battle);
            const unit = passenger.get(battle);
            if (
                carrier === undefined ||
                !canSearch(battle, host) ||
                unit === undefined ||
                !canBoard(battle, carrier, options)(unit)
            ) {
                return effects.remove(battle, ref(self));
            }

            // Disappearance stops locomotion but a WAIT followed by APPEAR would still run.
            const pause = route.addOverride(battle, passenger, {
                plan: {
                    startPosition: World.toTile(unit.position),
                    checkpoints: [],
                    destination: null,
                },
                offset: [0, 0],
                priority: 0,
                alwaysCheckCurrentPoint: false,
            });
            battle = effects.setState(pause.state, ref(self), { pause: pause.value });

            if (options.speedPerPassenger !== 0) {
                battle = update(
                    battle,
                    host,
                    locomotion.setSpeedContribution({
                        id: `@effect/${self.id}/passenger`,
                        group: null,
                        value: [modifier({ multiplier: options.speedPerPassenger })],
                    }),
                );
            }

            // Disappearance callbacks may remove either participant synchronously.
            return update(battle, passenger, presence.disappear());
        },
        onEnd(battle, self) {
            const { pause } = self.state;
            if (pause === null) {
                return battle;
            }

            const host = self.ref.host;
            if (options.speedPerPassenger !== 0) {
                battle = update(
                    battle,
                    host,
                    locomotion.removeSpeedContribution(`@effect/${self.id}/passenger`),
                );
            }
            if (passenger.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = update(battle, passenger, route.removeContext(pause));

            return release(battle, host.get(battle)!, passenger, options);
        },
    };
}

function canSearch(battle: BattleState, host: Ref<Carrier>): boolean {
    const carrier = host.get(battle);

    if (carrier === undefined || !living(carrier)) {
        return false;
    }

    // DurbusAbility.OnTick skips the control checks for a disappeared host.
    return (
        !presence.isPresent(carrier) ||
        (!shiftable.isUnbalanced(carrier) &&
            !isStunned(battle, host) &&
            !isFrozen(battle, host) &&
            !isLevitated(battle, host) &&
            !isSleeping(battle, host) &&
            !isIsolated(battle, host))
    );
}

function hasSeat(battle: BattleState, host: Ref<Carrier>, capacity: number): boolean {
    return (
        effects
            .forHost(battle, host)
            .filter((effect) => effect.definition.id === seatId && effect.lifecycle !== "ENDING")
            .reduce((count) => count + 1, 0) < capacity
    );
}

function search(battle: BattleState, host: Ref<Carrier>, options: Transport): BattleState {
    if (!canSearch(battle, host) || !hasSeat(battle, host, options.capacity)) {
        return battle;
    }

    const candidates = [...all(battle).filter(canBoard(battle, host.get(battle)!, options))];
    if (options.sortByHatred) {
        candidates.sort(hatred(battle));
    }
    for (const candidate of candidates) {
        if (!canSearch(battle, host) || !hasSeat(battle, host, options.capacity)) {
            break;
        }

        const passenger = ref(candidate);
        battle = effects.install(battle, host, seat(passenger, options), {
            source: host,
            scopes: [passenger],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: true,
        }).state;
    }

    return battle;
}

export function transport(options: Transport): Hooks {
    return Hooks.empty().set(tick, {
        id: "enemy/durbus/search",
        priority: 0,
        invoke: (battle, self) => ({
            state: route.hasRoute(self) ? search(battle, ref(self), options) : battle,
            value: undefined,
        }),
    });
}
