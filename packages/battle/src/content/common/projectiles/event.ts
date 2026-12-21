import {
    defineContentEvent,
    emitContentEvent,
    type State as BattleState,
} from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import type { WorldPosition } from "../../../core/geometry/coordinate.js";
import { add, ref, resolveTarget, type Projectile } from "../../../core/projectile/index.js";
import type { Unit } from "../../../core/unit/index.js";

export const projectileLaunched = defineContentEvent<{
    readonly projectile: Ref<Projectile>;
    readonly position: WorldPosition;
    readonly source: Ref<Unit> | null;
    readonly target: Ref<Unit> | null;
    readonly destination: WorldPosition;
}>("projectile.launched");

export const projectileImpact = defineContentEvent<{
    readonly projectile: Ref<Projectile>;
    readonly position: WorldPosition;
    readonly target: Ref<Unit> | null;
}>("projectile.impact");

export function launch(
    battle: BattleState,
    self: Projectile,
    source: Ref<Unit> | null,
): BattleState {
    const target = resolveTarget(battle, self);
    battle = emitContentEvent(battle, projectileLaunched, {
        projectile: ref(self),
        position: self.position,
        source,
        target,
        destination: target?.get(battle)?.position ?? self.position,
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
        projectile: ref(self),
        position,
        target,
    });
}
