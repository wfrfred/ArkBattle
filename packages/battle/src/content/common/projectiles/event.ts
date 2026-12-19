import {
    defineContentEvent,
    emitContentEvent,
    type State as BattleState,
} from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import type { WorldPosition } from "../../../core/geometry/coordinate.js";
import {
    add,
    eventPoint,
    type ProjectilePoint,
    type Projectile,
} from "../../../core/projectile/index.js";
import type { Unit } from "../../../core/unit/index.js";

export const projectileLaunched = defineContentEvent<
    ProjectilePoint & {
        readonly source: Ref<Unit> | null;
    }
>("projectile.launched");

export const projectileImpact = defineContentEvent<
    ProjectilePoint & {
        readonly target: Ref<Unit> | null;
    }
>("projectile.impact");

export function launch(
    battle: BattleState,
    self: Projectile,
    source: Ref<Unit> | null,
): BattleState {
    battle = emitContentEvent(battle, projectileLaunched, {
        ...eventPoint(self),
        source,
    });

    return add(battle, self);
}

export function impact(
    battle: BattleState,
    self: Projectile,
    target: Ref<Unit> | null,
    position: WorldPosition = self.position,
): BattleState {
    return emitContentEvent(battle, projectileImpact, {
        ...eventPoint(self, position),
        target,
    });
}
