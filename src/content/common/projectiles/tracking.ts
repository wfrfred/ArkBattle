import type { Ref } from "../../../core/common/ref.js";
import type { Result, State as BattleState } from "../../../core/battle/index.js";
import * as projectiles from "../../../core/projectile/index.js";
import type {
    Definition as ProjectileDefinition,
    Projectile,
} from "../../../core/projectile/index.js";

import { type WorldPosition } from "../../../core/geometry/coordinate.js";

import type { Unit } from "../../../core/unit/index.js";
import { towards } from "./motion.js";

export interface State {
    readonly source: Ref<Unit> | null;
    readonly target: Ref<Unit>;
    readonly destination: WorldPosition;
    readonly launchedAtTick: number;
}

export interface Definition<
    S extends State = State,
    T extends object = object,
> extends ProjectileDefinition<S, T> {
    readonly tracking: true;
}

export interface Presentation {
    readonly id: number;
    readonly source: number | null;
    readonly traceTarget: number;
    readonly position: WorldPosition;
    readonly destination: WorldPosition;
    readonly launchedAtTick: number;
}

export function project(battle: BattleState, reference: Ref<Projectile>): Presentation | undefined {
    const self = reference.get(battle);
    if (
        self === undefined ||
        !("tracking" in self.definition && self.definition.tracking === true)
    ) {
        return undefined;
    }

    const state = self.state as State;

    return {
        id: self.id,
        source: state.source?.id ?? null,
        traceTarget: state.target.id,
        position: self.position,
        destination: state.destination,
        launchedAtTick: state.launchedAtTick,
    };
}

export function move<S extends State>(
    battle: BattleState,
    self: Projectile<S>,
    speedPerTick: number,
    deltaTicks: number,
): Result<boolean> {
    const target = self.state.target.get(battle);
    const destination = target?.position ?? self.state.destination;
    const { position, reached } = towards(self.position, destination, speedPerTick, deltaTicks);

    return {
        state: projectiles.update(battle, projectiles.ref(self), {
            position,
            state: { ...self.state, destination },
        }),
        value: reached,
    };
}
