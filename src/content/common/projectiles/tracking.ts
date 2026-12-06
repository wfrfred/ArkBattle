import type { Ref } from "../../../core/common/ref.js";
import type { State as BattleState } from "../../../core/battle/index.js";
import type { Projectile } from "../../../core/projectile/index.js";

import { type WorldPosition } from "../../../core/geometry/coordinate.js";

import type { Unit } from "../../../core/unit/index.js";
import { towards } from "./motion.js";

export interface State {
    readonly target: Ref<Unit>;
    readonly destination: WorldPosition;
}

const reachRadius = 0.1;

export function move(
    battle: BattleState,
    self: Projectile<State>,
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
