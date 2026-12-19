import type { Result, State as BattleState } from "../../../core/battle/index.js";
import {
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
    assertPositiveNumber,
} from "../../../core/common/assert.js";
import { ref, type Ref } from "../../../core/common/ref.js";
import { Vec2 } from "../../../core/common/vector.js";
import type { WorldPosition } from "../../../core/geometry/coordinate.js";
import * as projectiles from "../../../core/projectile/index.js";
import { perSecondToPerTick } from "../../../core/tick.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import type { Unit } from "../../../core/unit/index.js";
import { launch } from "./event.js";
import { towards } from "./motion.js";

export interface State {
    readonly target: Ref<Unit>;
    readonly destination: WorldPosition;
}

export function target(
    _battle: BattleState,
    self: projectiles.Projectile<Pick<State, "target">>,
): Ref<Unit> {
    return self.state.target;
}

const reachRadius = 0.1;

export function move(
    battle: BattleState,
    self: projectiles.Projectile<State>,
    speedPerTick: number,
    deltaTicks: number,
): {
    readonly position: WorldPosition;
    readonly destination: WorldPosition;
    readonly reached: boolean;
} {
    const target = self.state.target.get(battle);
    const destination = target?.position ?? self.state.destination;
    const { position, reached } = towards(
        self.position,
        destination,
        speedPerTick,
        deltaTicks,
        reachRadius,
    );

    return {
        position: reached && target !== undefined ? destination : position,
        destination,
        reached,
    };
}

export interface FlightState extends State {
    readonly elapsedTicks: number;
}

export interface Progress {
    readonly position: WorldPosition;
    readonly destination: WorldPosition;
    readonly elapsedTicks: number;
    readonly reason: Extract<projectiles.EndReason, "ARRIVED" | "EXPIRED"> | null;
}

export function advance(
    battle: BattleState,
    self: projectiles.Projectile<FlightState>,
    speedPerTick: number,
    deltaTicks: number,
    lifetimeTicks: number,
): Progress {
    const elapsedTicks = self.state.elapsedTicks + deltaTicks;
    if (elapsedTicks >= lifetimeTicks) {
        return {
            position: self.position,
            destination: self.state.destination,
            elapsedTicks,
            reason: "EXPIRED",
        };
    }

    const moved = move(battle, self, speedPerTick, deltaTicks);

    return {
        position: moved.position,
        destination: moved.destination,
        elapsedTicks,
        reason: moved.reached ? "ARRIVED" : null,
    };
}

interface ShotState<H extends Unit, T extends Unit, S extends object> extends FlightState {
    readonly source: Ref<H>;
    readonly target: Ref<T>;
    readonly snapshot: S;
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

export type Shot<H extends Unit, T extends Unit, S extends object> = projectiles.Projectile<
    ShotState<H, T, S>
> &
    Capabilities;

export interface Parameters {
    readonly id: string;
    readonly speedPerSecond: number;
    readonly lifetimeTicks: number;
    readonly warmupTicks?: never;
    readonly flightTicks?: never;
}

export interface TimedParameters {
    readonly id: string;
    readonly warmupTicks: number;
    readonly flightTicks: number;
    readonly speedPerSecond?: never;
    readonly lifetimeTicks?: never;
}

function movement(
    parameters: Parameters | TimedParameters,
): (
    battle: BattleState,
    self: projectiles.Projectile<FlightState>,
    deltaTicks: number,
) => Progress {
    if (parameters.speedPerSecond !== undefined) {
        const { speedPerSecond, lifetimeTicks } = parameters;
        const speed = perSecondToPerTick(speedPerSecond);
        assertNonnegativeSafeInteger(lifetimeTicks, "projectile lifetimeTicks");

        return (battle, self, delta) => advance(battle, self, speed, delta, lifetimeTicks);
    }

    const { warmupTicks, flightTicks } = parameters;
    assertNonnegativeNumber(warmupTicks, "projectile warmupTicks");
    assertPositiveNumber(flightTicks, "projectile flightTicks");
    const arrival = warmupTicks + flightTicks;

    return (battle, self, delta) => {
        const elapsedTicks = self.state.elapsedTicks + delta;
        const destination = self.state.target.get(battle)?.position ?? self.state.destination;
        const start = Math.max(warmupTicks, self.state.elapsedTicks);
        const progress = Math.max(0, Math.min(1, (elapsedTicks - start) / (arrival - start)));

        return {
            position: Vec2.lerp(self.position, destination, progress),
            destination,
            elapsedTicks,
            reason: elapsedTicks >= arrival ? "ARRIVED" : null,
        };
    };
}

export function standard<H extends Unit & Sided, T extends Unit, S extends object>(
    parameters: Parameters | TimedParameters,
    onEnd: NonNullable<projectiles.Definition<ShotState<H, T, S>, Capabilities>["onEnd"]>,
) {
    type Definition = projectiles.Definition<ShotState<H, T, S>, Capabilities> &
        projectiles.Eliminatable["definition"];

    const progressAt = movement(parameters);

    const definition: Definition = {
        id: parameters.id,
        eliminatable: true,
        target,
        onTick(battle, self) {
            const identity = ref(self);
            const deltaTicks = projectiles.resolveMoveScale(self);
            const progress = progressAt(battle, self, deltaTicks);
            battle = projectiles.update(battle, identity, {
                position: progress.position,
                state: {
                    ...self.state,
                    elapsedTicks: progress.elapsedTicks,
                    destination: progress.destination,
                },
            });

            return progress.reason === null
                ? battle
                : projectiles.remove(battle, identity, progress.reason);
        },
        onEnd,
    };

    return (
        battle: BattleState,
        host: Ref<H>,
        targetRef: Ref<T>,
        snapshot: S,
    ): Result<Ref<Shot<H, T, S>> | null> => {
        const source = host.get(battle);
        const target = targetRef.get(battle);
        if (source?.lifecycle !== "ACTIVE" || target?.lifecycle !== "ACTIVE") {
            return { state: battle, value: null };
        }

        const initialized = projectiles.initialize<ShotState<H, T, S>, Capabilities, Definition>(
            battle,
            {
                definition,
                move: { contributions: [] },
                side: source.side.value,
                position: source.position,
                state: {
                    source: host,
                    target: targetRef,
                    destination: target.position,
                    elapsedTicks: 0,
                    snapshot,
                },
            },
        );

        return {
            state: launch(initialized.state, initialized.value, host),
            value: ref(initialized.value),
        };
    };
}
